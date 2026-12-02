/** Browser copy of the Host weather state: follows the `watch` stream and sends the page's requests through the Remote. */
import type { RemoteResult } from '@deepseek-ai/dsh-api-remotes/client'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { WeatherParams, WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import type { UiFailure, WeatherInjected, WeatherState } from './weather-actions.ts'

/** One open `watch` stream: its frames and how to close it. */
export interface WeatherFrames extends AsyncIterable<{ readonly value: WeatherSnapshot; accept(): void }> {
  /** Close the stream. */
  dispose(): Promise<void>
}

/** Remote calls of the Host weather service. */
export interface WeatherRemote {
  refresh: () => Promise<RemoteResult<WeatherSnapshot>>
  setParams: (params: WeatherParams) => Promise<RemoteResult<WeatherSnapshot>>
}

/** What the source needs from the browser runtime. */
export interface WeatherSourceOptions {
  readonly remote: WeatherRemote
  /** Open the reconnecting `watch` stream; `carrierFailed` runs each time the connection is lost. */
  readonly watch: (carrierFailed: () => void) => WeatherFrames
  /** Record a stream failure that ends observation. */
  readonly warn: (error: unknown) => void
}

/** The page's weather state, its failure notice, and the actions that reach the Host. */
export class WeatherSource {
  /** The latest frame. */
  readonly state: SnapshotStore<WeatherState> = createSnapshotStore<WeatherState>({ status: 'loading' })
  /** The failure of the latest refused request, until dismissed or followed by a success. */
  readonly failure: SnapshotStore<UiFailure | null> = createSnapshotStore<UiFailure | null>(null)

  private disposed = false
  private readonly frames: WeatherFrames
  private readonly observing: Promise<void>

  /** @param options - Remote calls, the stream opener, and the warning sink. */
  constructor(private readonly options: WeatherSourceOptions) {
    this.frames = options.watch(() => { this.state.set({ ...this.state.getSnapshot(), status: 'failed' }) })
    this.observing = this.observe()
  }

  /** Actions bound into the page; `hooks` are added by the plugin entry. */
  readonly actions: Omit<WeatherInjected, 'hooks'> = {
    refresh: async () => this.settled(await this.options.remote.refresh()),
    setParams: async params => this.settled(await this.options.remote.setParams(params)),
    clearFailure: () => { this.failure.set(null) },
  }

  /**
   * Stop following the Host.
   * @returns after the stream closes.
   */
  async dispose(): Promise<void> {
    this.disposed = true
    await this.frames.dispose()
    await this.observing
  }

  private settled(result: RemoteResult<WeatherSnapshot>): boolean {
    if (this.disposed) return false
    if (result.ok) {
      this.failure.set(null)
      return true
    }
    const refused = result.error.code === 'weather/refused' && result.error.details.code === 'invalid-params'
    this.failure.set(refused ? { key: 'error.invalid-params', params: { detail: result.error.message } } : { key: 'error.unknown', params: { detail: result.error.message } })
    return false
  }

  private async observe(): Promise<void> {
    try {
      for await (const item of this.frames) {
        // A frame the stream yielded just before disposal must not reach the disposed page.
        if (this.disposed) return
        this.state.set({ status: 'ready', snapshot: item.value })
        item.accept()
      }
    } catch (error) {
      if (this.disposed) return
      this.state.set({ ...this.state.getSnapshot(), status: 'failed' })
      this.options.warn(error)
    }
  }
}
