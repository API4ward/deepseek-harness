/**
 * Weather app: keeps the latest reading of a weather service, fetches it every
 * few minutes and on request, and lets the user and agents change the query.
 * The page reads it through the `weather` Remote namespace; agents read and
 * configure it through the `weather_read` and `weather_set_params` tools, and
 * a user message that mentions `@weather` carries the reading to the model.
 * @module @deepseek-ai/dsh-alfredgo-weather
 */
import type { Context } from '@deepseek-ai/cordis'
import { Service } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type { PreStepDecision } from '@deepseek-ai/dsh-agent'
import { HarnessError } from '@deepseek-ai/dsh-error'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { UserMessage } from '@deepseek-ai/dsh-llm'
import type { Domain } from '@deepseek-ai/dsh-storage-domain'
import type {} from '@deepseek-ai/dsh-tools'
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { fetchWeather } from './fetch.ts'
import { mentionsWeather, renderFailure, renderReading } from './mention.ts'
import { paramsSchema, weatherDomain } from './storage.ts'
import type { WeatherState } from './storage.ts'
import { registerWeatherTools } from './tools.ts'
import type {
  WeatherErrorCode, WeatherFailure, WeatherParams, WeatherReading, WeatherSnapshot, WeatherTrigger,
} from './types.ts'

export type * from './types.ts'

/** Attribution of the context message a `@weather` mention adds. */
export interface WeatherMessageSource {
  readonly kind: 'alfredgo-weather'
  readonly form: 'mention'
  /** ISO time of the reading the message shows; absent when no reading was available. */
  readonly fetchedAt?: string
}

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    'alfredgo-weather': WeatherMessageSource
  }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** The weather app: latest reading, query parameters, and scheduled fetches. */
    weather: WeatherService
  }
}

/** Plugin configuration. */
export interface Config {
  /** Weather service URL without a query. */
  endpoint: string
  /** Time between scheduled fetches, in milliseconds. */
  refreshIntervalMs: number
  /** Longest wait for one response, in milliseconds. */
  requestTimeoutMs: number
  /** Most UTF-8 bytes of weather JSON one `@weather` mention adds to the model context. */
  mentionMaxBytes: number
}

/** A weather request the service refused or could not complete, with a stable code. */
export class WeatherError extends HarnessError {
  declare readonly code: WeatherErrorCode

  /**
   * @param code - stable refusal class.
   * @param message - what failed and what the caller can do.
   * @param options - contained cause.
   */
  constructor(code: WeatherErrorCode, message: string, options?: ErrorOptions) {
    super(message, code, options)
  }
}

/** A fetch in flight and the parameters it uses. */
interface Running {
  readonly key: string
  readonly done: Promise<WeatherReading>
}

/**
 * The weather app's Host side. All state changes run on one chain; a fetch
 * requested while another with the same parameters runs joins it.
 */
export class WeatherService extends TypertRemoteService {
  static inject = ['storageDomain']

  static Config: z<Config> = z.object({
    endpoint: z.string().default('https://uapis.cn/api/v1/misc/weather'),
    refreshIntervalMs: z.number().step(1).min(60_000).default(300_000),
    requestTimeoutMs: z.number().step(1).min(1000).max(120_000).default(15_000),
    mentionMaxBytes: z.number().step(1).min(1024).max(262_144).default(16_384),
  })

  private readonly ready: Promise<Domain<typeof weatherDomain>>
  /** State as last committed; ahead of the domain while a write is queued, so concurrent changes compose. */
  private current: WeatherState | undefined
  private running: Running | undefined
  private failure: WeatherFailure | undefined
  private nextRefreshAt: number | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly stop = new AbortController()
  private readonly watchers = new Set<() => void>()

  /**
   * @param ctx - Host context with the storage domain facility.
   * @param config - validated settings.
   */
  constructor(ctx: Context, private readonly config: Config) {
    super(ctx, 'weather')
    if (!URL.canParse(config.endpoint)) throw new WeatherError('invalid-params', `weather: endpoint "${config.endpoint}" is not a URL`)
    this.ready = ctx.storageDomain.open(weatherDomain)
    ctx.effect(() => async () => {
      this.stop.abort()
      clearTimeout(this.timer)
      for (const wake of this.watchers) wake()
      await this.running?.done.catch(() => undefined)
      const domain = await this.ready.catch(() => undefined)
      await domain?.close()
    }, 'alfredgo-weather: storage and schedule')

    ctx.inject(['tools'], (scope) => { registerWeatherTools(scope, this) })
    ctx.on('agent/pre-step', async ({ signal }, next): Promise<PreStepDecision> => {
      const decision = await next()
      if (decision.kind === 'reject' || !decision.messages.some(message => message.source.kind === 'user' && mentionsWeather(message))) {
        return decision
      }
      return { ...decision, messages: await this.withMentionContext(decision.messages, signal) }
    })
  }

  async [Service.init](): Promise<void> {
    const { latest } = await this.state()
    const due = latest === undefined ? 0 : Date.parse(latest.fetchedAt) + this.config.refreshIntervalMs - Date.now()
    this.schedule(Math.max(0, due))
  }

  // --- Remote ------------------------------------------------------------------

  /**
   * Read the app state.
   * @returns parameters, latest reading, latest failure, and schedule.
   */
  @Remote
  async snapshot(): Promise<WeatherSnapshot> {
    const state = await this.state()
    return {
      params: state.params,
      ...state.latest === undefined ? {} : { latest: state.latest },
      ...this.failure === undefined ? {} : { failure: this.failure },
      refreshing: this.running !== undefined,
      refreshIntervalMs: this.config.refreshIntervalMs,
      ...this.nextRefreshAt === undefined ? {} : { nextRefreshAt: new Date(this.nextRefreshAt).toISOString() },
    }
  }

  /**
   * Follow the app state.
   * @param signal - cancellation owned by the Remote stream carrier.
   * @returns the current snapshot, then one after each change.
   */
  @Remote({ mode: 'stream' })
  async *watch(signal: AbortSignal): AsyncIterable<WeatherSnapshot> {
    let dirty = true
    let wake: (() => void) | undefined
    const changed = (): void => { dirty = true; wake?.() }
    this.watchers.add(changed)
    signal.addEventListener('abort', changed, { once: true })
    try {
      while (!signal.aborted && !this.stop.signal.aborted) {
        if (dirty) {
          dirty = false
          yield await this.snapshot()
          continue
        }
        await new Promise<void>((resolve) => { wake = resolve })
      }
    } finally {
      signal.removeEventListener('abort', changed)
      this.watchers.delete(changed)
    }
  }

  /**
   * Fetch now for the user.
   * @returns the state after the fetch, with its failure when it failed.
   */
  @Remote
  async refresh(): Promise<WeatherSnapshot> {
    await this.fetchNow('user').catch(() => undefined) // The failure is part of the returned snapshot.
    return this.snapshot()
  }

  /**
   * Replace the query parameters for the user, then fetch with them.
   * @param params - the complete new parameters; an absent field is cleared.
   * @returns the state after the fetch.
   * @throws {RemoteError} `weather/refused` with `invalid-params` when a field is malformed.
   */
  @Remote
  async setParams(params: WeatherParams): Promise<WeatherSnapshot> {
    await remote(() => this.configure(params, 'user'))
    await this.fetchNow('user').catch(() => undefined)
    return this.snapshot()
  }

  // --- native ------------------------------------------------------------------

  /**
   * The latest reading for the current parameters, fetching when there is none,
   * it was taken with other parameters, or `refresh` is set.
   * @param trigger - who asks.
   * @param refresh - fetch even when a current reading exists.
   * @param signal - the caller's cancellation; a shared fetch keeps running for others.
   * @returns the reading.
   * @throws {WeatherError} `fetch-failed` when a needed fetch fails.
   */
  async read(trigger: WeatherTrigger, refresh: boolean, signal?: AbortSignal): Promise<WeatherReading> {
    const state = await this.state()
    if (!refresh && state.latest !== undefined && paramsKey(state.latest.params) === paramsKey(state.params)) return state.latest
    return this.fetchNow(trigger, signal)
  }

  /**
   * Replace the query parameters. The next fetch uses them; this call does not fetch.
   * @param params - the complete new parameters; an absent field is cleared.
   * @param trigger - who changes them; named in the refusal message.
   * @returns the stored parameters.
   * @throws {WeatherError} `invalid-params` when a field is malformed.
   */
  async configure(params: WeatherParams, trigger: WeatherTrigger): Promise<WeatherParams> {
    const parsed = paramsSchema.safeParse(params)
    if (!parsed.success) {
      throw new WeatherError('invalid-params', `Invalid weather parameters (${trigger}): ${parsed.error.issues.map(issue => `${issue.path.join('.') || 'params'}: ${issue.message}`).join('; ')}`)
    }
    await this.commit(state => ({ ...state, params: parsed.data }))
    this.changed()
    return parsed.data
  }

  // --- internals ---------------------------------------------------------------

  /**
   * Fetch with the current parameters, joining a running fetch that uses them.
   * @param trigger - who asks.
   * @param signal - the caller's cancellation.
   * @returns the stored reading.
   */
  private async fetchNow(trigger: WeatherTrigger, signal?: AbortSignal): Promise<WeatherReading> {
    const { params } = await this.state()
    const key = paramsKey(params)
    let running = this.running
    if (running === undefined || running.key !== key) {
      const previous = running?.done.catch(() => undefined)
      const done = (async () => {
        await previous
        return this.fetchOnce(params, trigger)
      })()
      running = { key, done }
      this.running = running
      clearTimeout(this.timer)
      this.nextRefreshAt = undefined
      this.changed()
      const own = running
      void done.catch(() => undefined).finally(() => {
        if (this.running !== own) return
        this.running = undefined
        if (!this.stop.signal.aborted) this.schedule(this.config.refreshIntervalMs)
        this.changed()
      })
    }
    return signal === undefined ? running.done : untilAborted(running.done, signal)
  }

  private async fetchOnce(params: WeatherParams, trigger: WeatherTrigger): Promise<WeatherReading> {
    try {
      const signal = AbortSignal.any([this.stop.signal, AbortSignal.timeout(this.config.requestTimeoutMs)])
      const data = await fetchWeather(this.config.endpoint, params, signal)
      const reading: WeatherReading = { fetchedAt: new Date().toISOString(), params, trigger, data }
      await this.commit(state => ({ ...state, latest: reading }))
      this.failure = undefined
      return reading
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      this.failure = { at: new Date().toISOString(), trigger, message }
      this.ctx.logger.warn(`alfredgo-weather: ${trigger} fetch failed: ${message}`)
      throw new WeatherError('fetch-failed', `The weather service could not be read: ${message}`, { cause: error })
    }
  }

  private async state(): Promise<WeatherState> {
    const domain = await this.ready
    return this.current ?? domain.global.get()
  }

  /** Apply `change` to the latest committed state at once and queue its durable write. */
  private async commit(change: (state: WeatherState) => WeatherState): Promise<void> {
    const domain = await this.ready
    const next = change(this.current ?? domain.global.get())
    this.current = next
    await domain.global.set(next)
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer)
    this.nextRefreshAt = Date.now() + delayMs
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.fetchNow('schedule').catch(() => undefined) // Recorded as the failure the page shows.
    }, delayMs)
    this.timer.unref()
    this.changed()
  }

  /** Put the weather context right after each user message that mentions `@weather`. */
  private async withMentionContext(messages: readonly UserMessage[], signal: AbortSignal): Promise<UserMessage[]> {
    let context: UserMessage
    try {
      const reading = await this.read('mention', false, signal)
      context = createUserMessage({
        source: { kind: 'alfredgo-weather', form: 'mention', fetchedAt: reading.fetchedAt },
        content: [{ type: 'text', text: renderReading(reading, this.config.mentionMaxBytes) }],
      })
    } catch (error: unknown) {
      if (!(error instanceof WeatherError)) throw error
      context = createUserMessage({
        source: { kind: 'alfredgo-weather', form: 'mention' },
        content: [{ type: 'text', text: renderFailure(error.message) }],
      })
    }
    return messages.flatMap(message => message.source.kind === 'user' && mentionsWeather(message) ? [message, context] : [message])
  }

  private changed(): void {
    for (const wake of this.watchers) wake()
  }
}

export default WeatherService

/** Stable comparison key of a parameter set. */
function paramsKey(params: WeatherParams): string {
  return JSON.stringify(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))
}

/** Wait for `work` unless `signal` aborts first; the work itself continues. */
async function untilAborted<T>(work: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted()
  let onAbort: (() => void) | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => {
      onAbort = () => { reject(signal.reason instanceof Error ? signal.reason : new Error(String(signal.reason))) }
      signal.addEventListener('abort', onAbort, { once: true })
    })])
  } finally {
    if (onAbort !== undefined) signal.removeEventListener('abort', onAbort)
  }
}

/** Run a native method for a Remote caller, carrying its refusal code across the transport. */
async function remote<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work()
  } catch (error: unknown) {
    if (error instanceof WeatherError) throw new RemoteError('weather/refused', error.message, { code: error.code })
    throw error
  }
}
