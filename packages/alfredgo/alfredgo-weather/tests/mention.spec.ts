/** Request URLs and the bounded mention text. */
import { expect, it } from 'vitest'
import { weatherUrl } from '../src/fetch.ts'
import { renderReading } from '../src/mention.ts'

it('sends string fields as given and flags only when set', () => {
  expect(weatherUrl('https://w.test/weather', {}).href).toBe('https://w.test/weather')
  expect(weatherUrl('https://w.test/weather', { city: '北京', adcode: '110000', extended: true, hourly: false }).search)
    .toBe(`?adcode=110000&city=${encodeURIComponent('北京')}&extended=true`)
})

it('drops the largest fields until the JSON fits and names them', () => {
  const reading = {
    fetchedAt: '2026-12-02T06:00:00.000Z', params: {}, trigger: 'agent' as const,
    data: { city: '北京', hourly: Array.from({ length: 200 }, (_, hour) => ({ hour, temperature: 3 })), weather: '晴' },
  }
  const text = renderReading(reading, 1024)
  expect(text).toContain('{"city":"北京","weather":"晴"}')
  expect(text.endsWith('Fields left out to fit: hourly. Call weather_read to get every field.')).toBe(true)
  expect(renderReading(reading, 1_000_000)).not.toContain('left out')
})
