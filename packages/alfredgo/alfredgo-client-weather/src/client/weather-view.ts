/** Arrange a weather response, whose fields the page does not assume, into blocks the page can draw. */
import type { WeatherData, WeatherValue } from '@deepseek-ai/dsh-alfredgo-weather/client'

/** One scalar field. */
export interface ViewField {
  readonly name: string
  readonly value: string
}

/** A block of the page: scalar fields, or rows of an array of objects. */
export type ViewBlock =
  | { readonly kind: 'fields'; readonly name: string; readonly fields: readonly ViewField[] }
  | { readonly kind: 'table'; readonly name: string; readonly columns: readonly string[]; readonly rows: readonly (readonly string[])[] }

/** The headline and the blocks of one reading. */
export interface WeatherView {
  /** The `weather` text, such as 晴. */
  readonly condition?: string
  /** The `temperature` value. */
  readonly temperature?: string
  /** Top-level scalars first, then one block per nested object or array. */
  readonly blocks: readonly ViewBlock[]
}

/** Most columns one table shows; later scalar keys stay in the raw JSON. */
const MAX_COLUMNS = 12

/**
 * Lay out one reading.
 * @param data - the weather service's JSON object.
 * @returns the headline and blocks.
 */
export function viewOf(data: WeatherData): WeatherView {
  const top: ViewField[] = []
  const nested: ViewBlock[] = []
  for (const [name, value] of Object.entries(data)) {
    if (isRecord(value) || Array.isArray(value)) nested.push(blockOf(name, value))
    else top.push({ name, value: cellText(value) })
  }
  const condition = scalarText(data.weather)
  const temperature = scalarText(data.temperature)
  return {
    ...condition === undefined ? {} : { condition },
    ...temperature === undefined ? {} : { temperature },
    blocks: [...top.length === 0 ? [] : [{ kind: 'fields', name: '', fields: top } as const], ...nested],
  }
}

function blockOf(name: string, value: WeatherValue[] | { [key: string]: WeatherValue }): ViewBlock {
  if (Array.isArray(value)) {
    const objects = value.filter(isRecord)
    if (objects.length > 0) {
      const columns: string[] = []
      for (const row of objects) {
        for (const [key, cell] of Object.entries(row)) {
          if (!columns.includes(key) && !isRecord(cell) && !Array.isArray(cell) && columns.length < MAX_COLUMNS) columns.push(key)
        }
      }
      return { kind: 'table', name, columns, rows: objects.map(row => columns.map(column => cellText(row[column]))) }
    }
    return { kind: 'fields', name, fields: [{ name: '', value: value.map(cellText).join(', ') }] }
  }
  return { kind: 'fields', name, fields: Object.entries(value).map(([key, cell]) => ({ name: key, value: cellText(cell) })) }
}

function isRecord(value: WeatherValue): value is { [key: string]: WeatherValue } {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Text of a string or number field; `undefined` for anything else, including an absent field. */
function scalarText(value: WeatherValue | undefined): string | undefined {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined
}

/** Text of one cell: scalars as written, `—` for null or absent, nested values as JSON. */
function cellText(value: WeatherValue | undefined): string {
  if (value === null || value === undefined) return '—'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}
