/** The `@weather` entry of the composer's `@` menu; picking it writes the mention as plain text. */
import type { Context } from '@deepseek-ai/cordis'
import type { InputTriggerCandidate, InputTriggerServiceContract, InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import { IconLightOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { NS } from './locales.ts'

/** The mention the weather service recognizes in a user message. */
const MENTION = 'weather'

/**
 * Whether the typed `@` query selects the weather entry: a prefix of `weather` or of the localized page name.
 * @param query - text typed after `@`.
 * @param label - localized page name.
 * @returns whether the entry is offered.
 */
export function matchesWeather(query: string, label: string): boolean {
  const typed = query.trim().toLowerCase()
  return MENTION.startsWith(typed) || label.toLowerCase().startsWith(typed)
}

/**
 * Build the `@` menu source that offers `@weather`.
 * @param t - weather page dictionary.
 * @returns the source; picking writes `@weather ` so the Host finds the mention in the sent text.
 */
export function weatherMentionSource(t: (key: 'nav' | 'mention.description') => string): InputTriggerSource {
  return {
    trigger: '@',
    name: MENTION,
    order: 10,
    showGroupTitle: false,
    candidates(_session, { query, quoted }) {
      const label = t('nav')
      if (quoted === true || !matchesWeather(query, label)) return Promise.resolve([])
      const candidate: InputTriggerCandidate = {
        name: MENTION, label, description: t('mention.description'), icon: IconLightOutlineRegular,
      }
      return Promise.resolve([candidate])
    },
    onPick: () => ({ text: `@${MENTION} ` }),
  }
}

/**
 * Register the `@weather` entry while the input trigger pipeline is present.
 * @param ctx - scope that injected `inputTriggers` and `locale`.
 */
export function registerWeatherMention(ctx: Context): void {
  const t = ctx.locale.bind(NS)
  const triggers = ctx.get('inputTriggers') as InputTriggerServiceContract
  ctx.effect(() => triggers.registerSource(weatherMentionSource(t)), 'alfredgo-weather: @weather source')
}
