import { describe, expect, it, vi } from 'vitest'
import { RemoteError } from '@deepseek-ai/dsh-client-test-runtime'
import type { RemoteResult } from '@deepseek-ai/dsh-api-remotes/client'
import type { WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import { WeatherSource, type WeatherFrames, type WeatherRemote } from '../src/client/source.ts'

const snapshot: WeatherSnapshot = { params: {}, refreshing: false, refreshIntervalMs: 300_000 }
const ok = (value: WeatherSnapshot): Promise<RemoteResult<WeatherSnapshot>> => Promise.resolve({ ok: true, value })

/** A hand-fed `watch` stream. */
function frames() {
  const queue: (WeatherSnapshot | Error)[] = []
  let wake: (() => void) | undefined
  let closed = false
  const accepted = vi.fn()
  const stream: WeatherFrames = {
    async* [Symbol.asyncIterator]() {
      for (;;) {
        while (queue.length === 0 && !closed) await new Promise<void>((resolve) => { wake = resolve })
        if (closed) return
        const next = queue.shift()!
        if (next instanceof Error) throw next
        yield { value: next, accept: accepted }
      }
    },
    dispose: () => { closed = true; wake?.(); return Promise.resolve() },
  }
  return { stream, accepted, push: (value: WeatherSnapshot | Error) => { queue.push(value); wake?.() } }
}

function setup(remote: Partial<WeatherRemote> = {}) {
  const feed = frames()
  let carrierFailed = (): void => {}
  const warn = vi.fn()
  const source = new WeatherSource({
    remote: { refresh: () => ok(snapshot), setParams: () => ok(snapshot), ...remote },
    watch: (failed) => { carrierFailed = failed; return feed.stream },
    warn,
  })
  return { source, feed, warn, carrierFailed: () => { carrierFailed() } }
}

describe('WeatherSource', () => {
  it('shows each frame and marks the stream failed while the carrier reconnects', async () => {
    const { source, feed, carrierFailed } = setup()
    expect(source.state.getSnapshot()).toEqual({ status: 'loading' })
    feed.push(snapshot)
    await vi.waitFor(() => { expect(source.state.getSnapshot()).toEqual({ status: 'ready', snapshot }) })
    expect(feed.accepted).toHaveBeenCalledTimes(1)
    carrierFailed()
    expect(source.state.getSnapshot()).toEqual({ status: 'failed', snapshot })
    await source.dispose()
  })

  it('reports a stream that ends with an error', async () => {
    const { source, feed, warn } = setup()
    const error = new Error('gone')
    feed.push(error)
    await vi.waitFor(() => { expect(warn).toHaveBeenCalledWith(error) })
    expect(source.state.getSnapshot().status).toBe('failed')
    await source.dispose()
  })

  it('ignores frames and failures after disposal', async () => {
    const { source, feed, warn } = setup({ refresh: () => Promise.resolve({ ok: false, error: new RemoteError('gateway/internal', 'late', {}) }) })
    await source.dispose()
    feed.push(new Error('late'))
    expect(await source.actions.refresh()).toBe(false)
    expect(source.failure.getSnapshot()).toBeNull()
    expect(warn).not.toHaveBeenCalled()
  })

  it('turns refusals into page failures and clears them on success', async () => {
    const setParams = vi.fn<WeatherRemote['setParams']>()
      .mockResolvedValueOnce({ ok: false, error: new RemoteError('weather/refused', 'adcode: bad', { code: 'invalid-params' }) })
      .mockResolvedValueOnce({ ok: false, error: new RemoteError('gateway/internal', 'boom', {}) })
      .mockResolvedValueOnce({ ok: true, value: snapshot })
    const { source } = setup({ setParams })
    expect(await source.actions.setParams({ adcode: 'x' })).toBe(false)
    expect(source.failure.getSnapshot()).toEqual({ key: 'error.invalid-params', params: { detail: 'adcode: bad' } })
    expect(await source.actions.setParams({})).toBe(false)
    expect(source.failure.getSnapshot()).toEqual({ key: 'error.unknown', params: { detail: 'boom' } })
    expect(await source.actions.setParams({ city: '北京' })).toBe(true)
    expect(setParams).toHaveBeenLastCalledWith({ city: '北京' })
    expect(source.failure.getSnapshot()).toBeNull()
    source.failure.set({ key: 'error.unknown', params: { detail: 'x' } })
    source.actions.clearFailure()
    expect(source.failure.getSnapshot()).toBeNull()
    expect(await source.actions.refresh()).toBe(true)
    await source.dispose()
  })
})
