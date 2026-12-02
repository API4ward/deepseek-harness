// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { allowAllAccess, bindSnapshotSelector, contextMenuHook, makeTranslate, responsiveHooks, themeHooks } from '@deepseek-ai/dsh-client-test-runtime'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import type { UiFailure, WeatherState } from '../src/client/weather-actions.ts'
import { WeatherIcon } from '../src/client/WeatherIcon.tsx'
import { WeatherPage, type WeatherPageProps } from '../src/client/WeatherPage.tsx'
import { viewOf } from '../src/client/weather-view.ts'
import { de, en, es, fr, ja, pt, ru, zh } from '../src/client/locales.ts'

afterEach(cleanup)

const reading: WeatherSnapshot = {
  params: { city: '北京', forecast: true },
  latest: {
    fetchedAt: '2026-12-02T06:00:00.000Z', params: { city: '北京', forecast: true }, trigger: 'schedule',
    data: {
      city: '北京', weather: '晴', temperature: 3, alert: null, tags: ['dry', 'cold'],
      air: { aqi: 42, level: '优' },
      forecast: [{ date: '2026-12-03', high: 5, low: -4, wind: { dir: 'N' } }, { date: '2026-12-04', high: 6 }],
    },
  },
  refreshing: false,
  refreshIntervalMs: 300_000,
  nextRefreshAt: '2026-12-02T06:05:00.000Z',
}

/** The hooks every slot occupant receives from the client runtime. */
function standardProps() {
  return {
    ...responsiveHooks(),
    ...themeHooks(),
    useSessions: <T,>(select: (state: never) => T): T => select(undefined as never),
    useWorkspaces: <T,>(select: (state: never) => T): T => select(undefined as never),
    usePanelInfo: <T,>(select: (state: { activePanelId: null }) => T): T => select({ activePanelId: null }),
    useSessionStatus: <T,>(select: (state: Map<never, never>) => T): T => select(new Map<never, never>()),
    useSessionRetainInfo: () => undefined,
    useResource: () => { throw new Error('The weather page loads no document resources') },
    ...allowAllAccess,
    useContextMenu: contextMenuHook(),
  }
}

function setup(state: WeatherState = { status: 'ready', snapshot: reading }, t = makeTranslate(en)) {
  const weather = createSnapshotStore<WeatherState>(state)
  const failure = createSnapshotStore<UiFailure | null>(null)
  const actions = {
    refresh: vi.fn<WeatherPageProps['refresh']>(async () => true),
    setParams: vi.fn<WeatherPageProps['setParams']>(async () => true),
    clearFailure: () => { failure.set(null) },
  }
  const props = {
    t, useWeather: bindSnapshotSelector(weather), useFailure: bindSnapshotSelector(failure), ...standardProps(), ...actions,
  } as WeatherPageProps
  render(<WeatherPage {...props} />)
  return { weather, failure, actions }
}

const text = makeTranslate(en)

describe('weather page', () => {
  it('shows the headline, every field, tables for arrays of objects, and the schedule', () => {
    setup()
    expect(screen.getByText('3°')).toBeTruthy()
    expect(screen.getByText('晴', { selector: 'strong' })).toBeTruthy()
    const updated = text('updated', { time: new Date('2026-12-02T06:00:00.000Z').toLocaleString(), trigger: en['trigger.schedule'] })
    const next = text('next', { time: new Date('2026-12-02T06:05:00.000Z').toLocaleString() })
    expect(screen.getByText(updated, { exact: false }).textContent).toBe(`${updated} · ${next}`)
    const table = screen.getByRole('table')
    expect(within(table).getAllByRole('columnheader').map(cell => cell.textContent)).toEqual(['date', 'high', 'low'])
    expect(within(table).getAllByRole('row')[2]!.textContent).toBe('2026-12-046—')
    expect(screen.getByText('dry, cold')).toBeTruthy()
    expect(screen.getByText('优')).toBeTruthy()
  })

  it('refreshes on request and disables the button while a fetch runs', () => {
    const { actions, weather } = setup()
    fireEvent.click(screen.getByRole('button', { name: en.refresh }))
    expect(actions.refresh).toHaveBeenCalledTimes(1)
    act(() => { weather.set({ status: 'ready', snapshot: { ...reading, refreshing: true } }) })
    expect(screen.getByRole('button', { name: en.refreshing })).toHaveProperty('disabled', true)
  })

  it('saves the edited settings as a complete parameter set', () => {
    const { actions } = setup()
    fireEvent.change(screen.getByPlaceholderText(en.cityPlaceholder), { target: { value: ' Tokyo ' } })
    fireEvent.change(screen.getByPlaceholderText(en.adcodePlaceholder), { target: { value: '110000' } })
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'en' } })
    fireEvent.click(screen.getByRole('switch', { name: en['module.forecast'] }))
    fireEvent.click(screen.getByRole('switch', { name: en['module.hourly'] }))
    fireEvent.click(screen.getByRole('button', { name: en.save }))
    expect(actions.setParams).toHaveBeenCalledWith({ city: 'Tokyo', adcode: '110000', lang: 'en', hourly: true })
  })

  it('shows loading, stream, refusal, and fetch failures', () => {
    const { failure, weather } = setup({ status: 'loading' })
    expect(screen.getByText(en.loading)).toBeTruthy()
    act(() => { weather.set({ status: 'failed', snapshot: { params: {}, refreshing: true, refreshIntervalMs: 60_000, failure: { at: '2026-12-02T06:00:00.000Z', trigger: 'user', message: 'down' } } }) })
    expect(screen.getByText(en.streamFailed)).toBeTruthy()
    expect(screen.getByText(en.none)).toBeTruthy()
    expect(screen.getByText(text('failure', { time: new Date('2026-12-02T06:00:00.000Z').toLocaleString(), detail: 'down' }))).toBeTruthy()
    expect(screen.getByRole('button', { name: en.refreshing })).toHaveProperty('disabled', true)
    expect(screen.getByText(text('intro', { minutes: '1' }))).toBeTruthy()
    act(() => { failure.set({ key: 'error.invalid-params', params: { detail: 'adcode' } }) })
    fireEvent.click(screen.getByRole('button', { name: en.dismiss }))
    expect(failure.getSnapshot()).toBeNull()
  })

  it('names IP location when the reading has no city or code', () => {
    setup({ status: 'ready', snapshot: { ...reading, params: {}, latest: { ...reading.latest!, params: {}, data: { note: 'x' } } } })
    expect(screen.getByText(en['location.auto'])).toBeTruthy()
    expect(screen.queryByText('°', { exact: false })).toBeNull()
  })

  it('draws the panel icon', () => {
    const { container } = render(<WeatherIcon {...standardProps()} size={18} active={false} />)
    expect(container.querySelector('svg')).not.toBeNull()
  })
})

describe('viewOf', () => {
  it('keeps scalar arrays as one field and nested values as JSON', () => {
    expect(viewOf({ list: [1, [2]], deep: { inner: { x: 1 } } }).blocks).toEqual([
      { kind: 'fields', name: 'list', fields: [{ name: '', value: '1, [2]' }] },
      { kind: 'fields', name: 'deep', fields: [{ name: 'inner', value: '{"x":1}' }] },
    ])
  })
})

describe('dictionaries', () => {
  it('give every language the same keys and placeholders as the Chinese source', () => {
    const placeholders = (value: string): string[] => [...value.matchAll(/\{(\w+)\}/g)].map(match => match[1]!).sort()
    for (const dictionary of [en, ja, es, fr, de, ru, pt]) {
      expect(Object.keys(dictionary).sort()).toEqual(Object.keys(zh).sort())
      for (const [key, value] of Object.entries(zh)) {
        expect(placeholders((dictionary as Record<string, string>)[key]!), key).toEqual(placeholders(value))
      }
    }
  })

  it('renders the page in Chinese', () => {
    setup(undefined, makeTranslate(zh))
    expect(screen.getByRole('button', { name: zh.refresh })).toBeTruthy()
  })
})
