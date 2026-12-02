/**
 * Browser entry of the AlfredGo weather page: mounts the Host weather Remote,
 * follows its `watch` stream, and registers the main-panel page and its sidebar entry.
 */
import type { Context } from '@deepseek-ai/cordis'
import weatherRemote from '@deepseek-ai/dsh-alfredgo-weather/remote'
import type {} from '@deepseek-ai/dsh-alfredgo-weather/remote'
import type { WeatherSnapshot } from '@deepseek-ai/dsh-alfredgo-weather/client'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import { NS, zh, en, ja, es, fr, de, ru, pt } from './locales.ts'
import { registerWeatherMention } from './mention-source.ts'
import { WeatherSource } from './source.ts'
import type { WeatherInjected } from './weather-actions.ts'
import { WeatherIcon } from './WeatherIcon.tsx'
import { WeatherPage } from './WeatherPage.tsx'

/** Services the page needs before it can mount its Remote and register its seats. */
export const inject = ['remote', 'slots', 'locale']

const PANEL_ID = 'weather' as MainPanelId

function registerUi(ctx: Context): () => Promise<void> {
  ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'alfredgo-weather: dictionaries')
  const source = new WeatherSource({
    remote: ctx.remote.weather,
    watch: carrierFailed => ctx.remote.$stream<WeatherSnapshot>({
      name: 'Weather',
      open: signal => ctx.remote.weather.watch(signal),
      ended: () => new Error('Weather stream ended'),
      carrierFailed,
    }),
    warn: (error) => { ctx.logger.warn('weather stream failed; reload the page to reconnect: %s', error) },
  })
  const injected: WeatherInjected = { hooks: { weather: source.state, failure: source.failure }, ...source.actions }
  const t = ctx.locale.bind(NS)
  ctx.slots.inject('main', () => ctx.slots.register({
    name: 'main', key: PANEL_ID, locale: NS, inject: () => injected,
  }, WeatherPage))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
    name: 'sidebar.panellist', id: PANEL_ID, order: 21, locale: NS, label: () => t('nav'),
  }, WeatherIcon))
  ctx.inject(['inputTriggers', 'locale'], registerWeatherMention)
  return () => source.dispose()
}

/**
 * Activate the weather page.
 * @param ctx - Client runtime.
 * @returns disposer of the UI and the Remote contribution.
 */
export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const disposeRemote = await ctx.remote.$mount(weatherRemote)
  const ui = ctx.inject(['remote.weather'], registerUi)
  try { await ui } catch (error) { await ui.dispose(); await disposeRemote(); throw error }
  return async () => { await ui.dispose(); await disposeRemote() }
}
