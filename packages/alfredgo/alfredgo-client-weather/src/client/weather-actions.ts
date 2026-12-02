/** State and actions the weather page receives through slot injection. */
import type { ObservableSnapshot } from '@deepseek-ai/dsh-client-store'
import type { WeatherParams, WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import type { WeatherKey } from './locales.ts'

/** Failure text the page shows: a dictionary key and its parameters. */
export interface UiFailure {
  readonly key: WeatherKey
  readonly params: Readonly<Record<string, string>>
}

/** The Host state with the state of the stream that delivers it. */
export interface WeatherState {
  /** `loading` before the first frame, `failed` while the stream is reconnecting or has ended. */
  readonly status: 'loading' | 'ready' | 'failed'
  /** The latest frame; absent before the first one. */
  readonly snapshot?: WeatherSnapshot
}

/** Everything bound into the weather page. */
export interface WeatherInjected {
  hooks: {
    weather: ObservableSnapshot<WeatherState>
    failure: ObservableSnapshot<UiFailure | null>
  }
  /** Fetch now. @returns whether the Host answered; a failed fetch shows in the snapshot. */
  refresh: () => Promise<boolean>
  /** Replace the query parameters and fetch with them. @returns whether the Host accepted them. */
  setParams: (params: WeatherParams) => Promise<boolean>
  clearFailure: () => void
}
