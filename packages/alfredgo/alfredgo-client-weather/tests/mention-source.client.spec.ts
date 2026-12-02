import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import type { ClientSessionContext, InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import { matchesWeather, registerWeatherMention, weatherMentionSource } from '../src/client/mention-source.ts'

const session: ClientSessionContext = { sessionId: 's1' as ClientSessionContext['sessionId'] }
const t = (key: 'nav' | 'mention.description') => key === 'nav' ? '天气' : 'Attach the reading'
const ask = (source: InputTriggerSource, query: string, quoted = false) =>
  source.candidates(session, { query, quoted, position: 'leading', drilled: false, signal: new AbortController().signal })

describe('matchesWeather', () => {
  it('matches a prefix of the mention name or of the localized label, ignoring case and spaces', () => {
    expect(matchesWeather('', '天气')).toBe(true)
    expect(matchesWeather(' WEA', '天气')).toBe(true)
    expect(matchesWeather('天', '天气')).toBe(true)
    expect(matchesWeather('x', '天气')).toBe(false)
  })
})

describe('weatherMentionSource', () => {
  it('offers the weather entry for a matching query and nothing otherwise', async () => {
    const source = weatherMentionSource(t)
    expect(source).toMatchObject({ trigger: '@', name: 'weather' })
    const [candidate] = await ask(source, 'wea')
    expect(candidate).toMatchObject({ name: 'weather', label: '天气', description: 'Attach the reading' })
    expect(await ask(source, 'zzz')).toEqual([])
    expect(await ask(source, 'wea', true)).toEqual([])
  })

  it('writes the mention as plain text when picked', () => {
    const source = weatherMentionSource(t)
    expect(source.onPick({ candidate: { name: 'weather' } } as never)).toEqual({ text: '@weather ' })
  })
})

describe('registerWeatherMention', () => {
  it('registers the source while the plugin lives and removes it on dispose', async () => {
    const ctx = new Context()
    const registered = new Set<InputTriggerSource>()
    ctx.provide('locale', { bind: () => t } as never)
    ctx.provide('inputTriggers', {
      registerSource: (src: InputTriggerSource) => { registered.add(src); return () => { registered.delete(src) } },
    } as never)
    const fiber = ctx.plugin({ inject: ['inputTriggers', 'locale'], apply: registerWeatherMention })
    await fiber.await()
    expect([...registered].map(src => src.name)).toEqual(['weather'])
    await fiber.dispose()
    expect(registered.size).toBe(0)
  })
})
