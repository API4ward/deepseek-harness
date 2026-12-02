/** Model tools of the weather app. */
import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import type { InferValue } from '@deepseek-ai/dsh-tools'
import type { WeatherService } from './index.ts'
import type { WeatherReading } from './types.ts'

const PARAMETERS = {
  city: { type: 'string', description: 'City name in Chinese or English, such as 北京 or Tokyo.' },
  adcode: { type: 'string', description: 'Six-digit Chinese administrative division code, such as 110000. Takes priority over city.' },
  lang: { type: 'string', enum: ['zh', 'en'], description: 'Language of text fields; zh when omitted. Life indices are Chinese only.' },
  extended: { type: 'boolean', description: 'Add feels-like temperature, visibility, pressure, UV, precipitation, cloud cover, and air quality.' },
  forecast: { type: 'boolean', description: 'Add up to seven days of daily forecast.' },
  hourly: { type: 'boolean', description: 'Add a 24-hour hourly forecast.' },
  minutely: { type: 'boolean', description: 'Add minute-level precipitation forecast.' },
  indices: { type: 'boolean', description: 'Add 18 life indices such as clothing, UV, car washing, and sports.' },
} as const

const READING_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    fetched_at: { type: 'string', required: true },
    params: { type: 'object', required: true, additionalProperties: false, properties: PARAMETERS },
    weather: { type: 'json', required: true },
  },
} as const

type ReadingValue = InferValue<typeof READING_SCHEMA>

function view(reading: WeatherReading): ReadingValue {
  return { fetched_at: reading.fetchedAt, params: { ...reading.params }, weather: reading.data }
}

const output = {
  schema: READING_SCHEMA,
  render: (_args: unknown, value: ReadingValue) => [{ type: 'text' as const, text: JSON.stringify(value) }],
}

/**
 * Register `weather_read` and `weather_set_params` for the plugin's lifetime.
 * @param ctx - context carrying the tool registry.
 * @param weather - the weather service.
 */
export function registerWeatherTools(ctx: Context, weather: WeatherService): void {
  ctx.tools.register(defineTool({
    name: 'weather_read',
    description: 'Read the weather app: the latest weather reading for the location and options the app is set to. The app refreshes every few minutes; set refresh to fetch now.',
    parameters: {
      refresh: { type: 'boolean', description: 'Fetch a new reading instead of returning the latest one.' },
    },
    output,
    isConcurrencySafe: () => true,
    async execute(args, exec) {
      return view(await weather.read('agent', args.refresh === true, exec.signal))
    },
  }))

  ctx.tools.register(defineTool({
    name: 'weather_set_params',
    description: 'Change what the weather app shows: replace its location and options, then fetch a reading with them. Fields you omit are cleared; with neither adcode nor city the service locates by IP address. The user sees the change on the weather page.',
    parameters: PARAMETERS,
    output,
    async execute(args, exec) {
      await weather.configure(args, 'agent')
      return view(await weather.read('agent', true, exec.signal))
    },
  }))
}
