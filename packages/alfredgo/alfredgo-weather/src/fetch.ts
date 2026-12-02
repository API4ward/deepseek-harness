/** One request to the weather service. */
import { dataSchema } from './storage.ts'
import type { WeatherData, WeatherParams } from './types.ts'

/** The query fields in the order the service documents them. */
const QUERY_FIELDS = ['adcode', 'city', 'lang', 'extended', 'forecast', 'hourly', 'minutely', 'indices'] as const

/**
 * Build the request URL: string fields as given, flags only when true.
 * @param endpoint - weather service URL without a query.
 * @param params - query parameters.
 * @returns the request URL.
 */
export function weatherUrl(endpoint: string, params: WeatherParams): URL {
  const url = new URL(endpoint)
  for (const field of QUERY_FIELDS) {
    const value = params[field]
    if (typeof value === 'string') url.searchParams.set(field, value)
    else if (value === true) url.searchParams.set(field, 'true')
  }
  return url
}

/**
 * Fetch one reading.
 * @param endpoint - weather service URL without a query.
 * @param params - query parameters.
 * @param signal - cancellation and timeout of the request.
 * @returns the response's JSON object.
 * @throws {Error} with a readable message when the request fails, the status is not 2xx, or the body is not a JSON object.
 */
export async function fetchWeather(endpoint: string, params: WeatherParams, signal: AbortSignal): Promise<WeatherData> {
  const response = await fetch(weatherUrl(endpoint, params), { headers: { accept: 'application/json' }, signal })
  const text = await response.text()
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch (error: unknown) {
    // A non-JSON body is reported with its status below; the parse error adds nothing.
    void error
    body = undefined
  }
  if (!response.ok) {
    const detail = isObject(body) && typeof body.message === 'string' ? body.message : text.slice(0, 200)
    throw new Error(`weather service answered ${response.status}: ${detail}`)
  }
  const data = dataSchema.safeParse(body)
  if (!data.success) throw new Error('weather service answered with a body that is not a JSON object')
  return data.data
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
