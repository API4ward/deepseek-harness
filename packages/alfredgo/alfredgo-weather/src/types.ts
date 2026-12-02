/** Wire and storage vocabulary of the weather app. */

/** Language of the weather service's text fields. */
export type WeatherLang = 'zh' | 'en'

/**
 * Query parameters of the weather service. An absent `adcode` and `city`
 * locate by the requesting machine's IP address; `adcode` wins over `city`.
 * An absent module flag leaves that module out of the reading.
 */
export interface WeatherParams {
  /** City name in Chinese or English, such as `北京` or `Tokyo`. */
  readonly city?: string
  /** Administrative division code, such as `110000`. */
  readonly adcode?: string
  /** Language of text fields; the service defaults to `zh`. */
  readonly lang?: WeatherLang
  /** Feels-like temperature, visibility, pressure, UV, precipitation, cloud cover, and air quality. */
  readonly extended?: boolean
  /** Up to seven days of daily forecast. */
  readonly forecast?: boolean
  /** Twenty-four hours of hourly forecast. */
  readonly hourly?: boolean
  /** Minute-level precipitation forecast. */
  readonly minutely?: boolean
  /** Eighteen life indices; the service writes them in Chinese only. */
  readonly indices?: boolean
}

/** One JSON value of a weather response. */
export type WeatherValue = string | number | boolean | null | WeatherValue[] | { [key: string]: WeatherValue }

/** The weather service's JSON object, kept as received. */
export interface WeatherData {
  [key: string]: WeatherValue
}

/** What started a fetch. */
export type WeatherTrigger = 'schedule' | 'user' | 'agent' | 'mention'

/** One successful fetch. */
export interface WeatherReading {
  /** ISO time the response arrived. */
  readonly fetchedAt: string
  /** Parameters the fetch used. */
  readonly params: WeatherParams
  readonly trigger: WeatherTrigger
  readonly data: WeatherData
}

/** The latest failed fetch, kept until a later fetch succeeds. */
export interface WeatherFailure {
  /** ISO time the fetch failed. */
  readonly at: string
  readonly trigger: WeatherTrigger
  /** What failed, in words. */
  readonly message: string
}

/** Everything the weather page shows. */
export interface WeatherSnapshot {
  /** Parameters the next fetch uses. */
  readonly params: WeatherParams
  /** The latest successful reading; absent before the first one. */
  readonly latest?: WeatherReading
  /** The latest failure after the latest success. */
  readonly failure?: WeatherFailure
  /** A fetch is in flight. */
  readonly refreshing: boolean
  /** Time between scheduled fetches, in milliseconds. */
  readonly refreshIntervalMs: number
  /** ISO time of the next scheduled fetch; absent while one runs. */
  readonly nextRefreshAt?: string
}

/** Stable refusal classes of the weather service. */
export type WeatherErrorCode = 'invalid-params' | 'fetch-failed'

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface RemoteErrorDetailsMap {
    /** A weather request the service refused or could not complete. */
    'weather/refused': { readonly code: WeatherErrorCode }
  }
}
