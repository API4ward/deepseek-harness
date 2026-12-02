/** Durable weather app state: the query parameters and the latest reading. */
import { z } from 'zod'
import { defineDomain } from '@deepseek-ai/dsh-storage-domain'
import type { WeatherData, WeatherParams, WeatherReading } from './types.ts'

/** Query parameters as stored and as accepted from the Remote and the model. */
export const paramsSchema: z.ZodType<WeatherParams> = z.object({
  city: z.string().trim().min(1).max(100).exactOptional(),
  adcode: z.string().regex(/^\d{6}$/).exactOptional(),
  lang: z.enum(['zh', 'en']).exactOptional(),
  extended: z.boolean().exactOptional(),
  forecast: z.boolean().exactOptional(),
  hourly: z.boolean().exactOptional(),
  minutely: z.boolean().exactOptional(),
  indices: z.boolean().exactOptional(),
}).strict()

/** A weather response body: any JSON object. */
export const dataSchema: z.ZodType<WeatherData> = z.record(z.string(), z.json())

const readingSchema: z.ZodType<WeatherReading> = z.object({
  fetchedAt: z.iso.datetime({ precision: 3 }),
  params: paramsSchema,
  trigger: z.enum(['schedule', 'user', 'agent', 'mention']),
  data: dataSchema,
}).strict()

/** Stored state of the weather app. */
export interface WeatherState {
  readonly params: WeatherParams
  readonly latest?: WeatherReading
}

const stateSchema: z.ZodType<WeatherState> = z.object({ params: paramsSchema, latest: readingSchema.exactOptional() }).strict()
const initialState: WeatherState = { params: {} }

/** The `alfredgo_weather` storage domain: one global record. */
export const weatherDomain = defineDomain({
  name: 'alfredgo_weather',
  version: 1,
  global: { schema: stateSchema, initial: initialState },
  tables: {},
})
