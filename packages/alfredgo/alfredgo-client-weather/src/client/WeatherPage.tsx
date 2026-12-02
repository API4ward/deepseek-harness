/** Main-panel page of the weather app: the latest reading, its schedule, and the query settings. */
import { useState, type ReactNode } from 'react'
import { Button, Input, Switch } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import type { WeatherLang, WeatherParams, WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import type { WeatherKey } from './locales.ts'
import type { NS } from './locales.ts'
import type { WeatherInjected } from './weather-actions.ts'
import { viewOf, type ViewBlock } from './weather-view.ts'
import css from './WeatherPage.module.css'

/** Props of the weather page: the main-panel runtime, the dictionary, and the injected state and actions. */
export type WeatherPageProps = PropsRuntime<'main'> & PropsLocale<typeof NS> & InjectFace<WeatherInjected>

/** Module flags in the order the settings list them. */
const MODULES = ['extended', 'forecast', 'hourly', 'minutely', 'indices'] as const

/**
 * Render the latest reading with the refresh control and the settings form.
 * @param props - injected weather state, actions, and the dictionary.
 * @returns the page.
 */
export function WeatherPage(props: WeatherPageProps): ReactNode {
  const { t, useWeather, useFailure, refresh, clearFailure } = props
  const state = useWeather(current => current)
  const failure = useFailure(current => current)
  const snapshot = state.snapshot
  const time = (iso: string): string => new Date(iso).toLocaleString()

  return (
    <div className={css.page}>
      <div className={css.head}>
        <h2>{t('nav')}</h2>
        <Button variant="outline" size="sm" disabled={snapshot === undefined || snapshot.refreshing} onClick={() => { void refresh() }}>
          {snapshot?.refreshing === true ? t('refreshing') : t('refresh')}
        </Button>
      </div>
      <p className={css.muted}>{t('intro', { minutes: String(Math.round((snapshot?.refreshIntervalMs ?? 300_000) / 60_000)) })}</p>
      {state.status === 'loading' && <p className={css.muted} role="status">{t('loading')}</p>}
      {state.status === 'failed' && <p className={css.muted} role="status">{t('streamFailed')}</p>}
      {failure !== null && (
        <p className={css.failure} role="alert">
          <span>{t(failure.key, failure.params)}</span>
          <Button variant="ghost" size="sm" onClick={clearFailure}>{t('dismiss')}</Button>
        </p>
      )}
      {snapshot?.failure !== undefined && (
        <p className={css.failure} role="alert">{t('failure', { time: time(snapshot.failure.at), detail: snapshot.failure.message })}</p>
      )}
      {snapshot !== undefined && <Reading {...props} snapshot={snapshot} time={time} />}
      {snapshot !== undefined && (
        <Settings key={JSON.stringify(snapshot.params)} {...props} params={snapshot.params} disabled={snapshot.refreshing} />
      )}
    </div>
  )
}

function Reading({ t, snapshot, time }: WeatherPageProps & { snapshot: WeatherSnapshot; time: (iso: string) => string }): ReactNode {
  const latest = snapshot.latest
  if (latest === undefined) return <p className={css.muted}>{t('none')}</p>
  const view = viewOf(latest.data)
  const location = latest.params.adcode ?? latest.params.city ?? t('location.auto')
  return (
    <section className={css.section} aria-label={t('nav')}>
      <div className={css.hero}>
        {view.temperature !== undefined && <span className={css.temperature}>{view.temperature}°</span>}
        <div className={css.heroText}>
          {view.condition !== undefined && <strong>{view.condition}</strong>}
          <span className={css.muted}>{location}</span>
        </div>
      </div>
      <p className={css.muted}>
        {t('updated', { time: time(latest.fetchedAt), trigger: t(`trigger.${latest.trigger}`) })}
        {snapshot.nextRefreshAt !== undefined && <> · {t('next', { time: time(snapshot.nextRefreshAt) })}</>}
      </p>
      {view.blocks.map(block => <Block key={block.name} block={block} />)}
      <details className={css.raw}>
        <summary>{t('details')}</summary>
        <pre>{JSON.stringify(latest.data, null, 2)}</pre>
      </details>
    </section>
  )
}

function Block({ block }: { block: ViewBlock }): ReactNode {
  return (
    <div className={css.block}>
      {block.name !== '' && <h3>{block.name}</h3>}
      {block.kind === 'fields'
        ? (
          <dl className={css.fields}>
            {block.fields.map(field => (
              <div key={field.name} className={css.field}>
                {field.name !== '' && <dt>{field.name}</dt>}
                <dd>{field.value}</dd>
              </div>
            ))}
          </dl>
        )
        : (
          <div className={css.tableScroll}>
            <table className={css.table}>
              <thead><tr>{block.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>
                {block.rows.map((row, index) => (
                  // Rows of a reading have no identity of their own; the next reading replaces them all.
                  <tr key={index}>{row.map((cell, column) => <td key={block.columns[column]}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  )
}

function Settings({ t, setParams, params, disabled }: WeatherPageProps & { params: WeatherParams; disabled: boolean }): ReactNode {
  const [city, setCity] = useState(params.city ?? '')
  const [adcode, setAdcode] = useState(params.adcode ?? '')
  const [lang, setLang] = useState<WeatherLang>(params.lang ?? 'zh')
  const [modules, setModules] = useState<Record<typeof MODULES[number], boolean>>({
    extended: params.extended === true,
    forecast: params.forecast === true,
    hourly: params.hourly === true,
    minutely: params.minutely === true,
    indices: params.indices === true,
  })

  const submit = (): void => {
    const next: { -readonly [K in keyof WeatherParams]: WeatherParams[K] } = {}
    if (city.trim() !== '') next.city = city.trim()
    if (adcode.trim() !== '') next.adcode = adcode.trim()
    if (lang !== 'zh') next.lang = lang
    for (const name of MODULES) if (modules[name]) next[name] = true
    void setParams(next)
  }

  return (
    <form className={css.section} aria-label={t('settings')} onSubmit={(event) => { event.preventDefault(); submit() }}>
      <h3>{t('settings')}</h3>
      <div className={css.row}>
        <label className={css.input}>
          <span>{t('city')}</span>
          <Input value={city} maxLength={100} placeholder={t('cityPlaceholder')} onChange={(event) => { setCity(event.target.value) }} />
        </label>
        <label className={css.input}>
          <span>{t('adcode')}</span>
          <Input value={adcode} maxLength={6} inputMode="numeric" placeholder={t('adcodePlaceholder')} onChange={(event) => { setAdcode(event.target.value) }} />
        </label>
        <label className={css.input}>
          <span>{t('lang')}</span>
          <select className={css.select} value={lang} onChange={(event) => { setLang(event.target.value === 'en' ? 'en' : 'zh') }}>
            <option value="zh">{t('lang.zh')}</option>
            <option value="en">{t('lang.en')}</option>
          </select>
        </label>
      </div>
      <ul className={css.modules}>
        {MODULES.map((name) => {
          const label = t(`module.${name}` satisfies WeatherKey)
          return (
            <li key={name}>
              <Switch label={label} checked={modules[name]} onChange={(checked) => { setModules({ ...modules, [name]: checked }) }} />
              <span>{label}</span>
            </li>
          )
        })}
      </ul>
      <div>
        <Button type="submit" variant="primary" size="sm" disabled={disabled}>{t('save')}</Button>
      </div>
    </form>
  )
}
