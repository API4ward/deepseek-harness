/**
 * The weather app booted from a cordis.yml through the real Loader, over the real tool runtime, Session store,
 * and JSON storage. The weather service is a stubbed `fetch`; the Agent is a fixture; no model runs.
 */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { unsupportedInbox, unsupportedModel } from '@deepseek-ai/dsh-agent-loop-testkit'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { ToolCallId } from '@deepseek-ai/dsh-llm/types'
import { createScope } from '@deepseek-ai/dsh-scope'
import SessionStore from '@deepseek-ai/dsh-session'
import type { SessionId } from '@deepseek-ai/dsh-session'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import Storage from '@deepseek-ai/dsh-storage'
import * as StorageDomain from '@deepseek-ai/dsh-storage-domain'
import * as StorageJson from '@deepseek-ai/dsh-storage-json'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import * as NativeToolRegistry from '@deepseek-ai/dsh-tool-registry-native'
import { executeToolFixture } from '@deepseek-ai/dsh-tool-testkit'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { ToolStep } from '@deepseek-ai/dsh-tools/pipeline'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import WeatherService from '../src/index.ts'

const SIGNAL = new AbortController().signal
const roots: string[] = []
const contexts = new Set<Context>()
let requested: URL[] = []

beforeEach(() => {
  requested = []
  vi.stubGlobal('fetch', vi.fn(async (input: URL | string) => {
    const url = new URL(input)
    requested.push(url)
    return Response.json({ city: url.searchParams.get('city') ?? 'IP', weather: '晴' })
  }))
})

afterEach(async () => {
  for (const ctx of contexts) await ctx.fiber.dispose()
  contexts.clear()
  for (const root of roots.splice(0)) await rm(root, { recursive: true, force: true })
  vi.unstubAllGlobals()
})

/** Boot a cordis.yml with the weather row; reuse `root` to reopen stored state. */
async function boot(root: string): Promise<Context> {
  const configPath = join(root, 'cordis.yml')
  await writeFile(configPath, [
    "- name: '@deepseek-ai/dsh-session'",
    "- name: '@deepseek-ai/dsh-session-projection'",
    "- name: '@deepseek-ai/dsh-agent'",
    "- name: '@deepseek-ai/dsh-system-prompt'",
    "- name: '@deepseek-ai/dsh-tools'",
    "- name: '@deepseek-ai/dsh-tool-registry-native'",
    "- name: '@deepseek-ai/dsh-storage'",
    "- name: '@deepseek-ai/dsh-storage-json'",
    '  config:',
    `    root: ${JSON.stringify(join(root, 'storages'))}`,
    "- name: '@deepseek-ai/dsh-storage-domain'",
    '  config:',
    '    backend: json',
    "- name: '@deepseek-ai/dsh-alfredgo-weather'",
    '  config:',
    '    endpoint: https://weather.test/weather',
    '    refreshIntervalMs: 600000',
    '',
  ].join('\n'))

  const ctx = new Context()
  contexts.add(ctx)
  ctx.baseUrl = pathToFileURL(root).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  const modules = new Map<string, unknown>([
    ['@deepseek-ai/dsh-session', SessionStore],
    ['@deepseek-ai/dsh-session-projection', SessionProjectionRegistry],
    ['@deepseek-ai/dsh-agent', AgentRegistry],
    ['@deepseek-ai/dsh-system-prompt', SystemPrompt],
    ['@deepseek-ai/dsh-tools', ToolRuntime],
    ['@deepseek-ai/dsh-tool-registry-native', NativeToolRegistry],
    ['@deepseek-ai/dsh-storage', Storage],
    ['@deepseek-ai/dsh-storage-json', StorageJson],
    ['@deepseek-ai/dsh-storage-domain', StorageDomain],
    ['@deepseek-ai/dsh-alfredgo-weather', WeatherService],
  ])
  ctx.loader.internal = {
    version: 'v2',
    async import(specifier: string) {
      if (!modules.has(specifier)) throw new Error(`unexpected Loader import: ${specifier}`)
      return modules.get(specifier)
    },
  } as never
  await ctx.loader.create({ name: 'cordis:include', config: { path: pathToFileURL(configPath).href } })
  await ctx.loader.await()
  for (const entry of ctx.loader.entries()) await entry.fiber?.await()
  return ctx
}

/** Register an idle Agent fixture over a real Session. */
async function agent(ctx: Context): Promise<Agent> {
  const session = ctx.sessions.create(brandString<SessionId>('weather-session'))
  const scope: { ctx?: Context } = {}
  const value: Agent = {
    id: session.id, options: {}, session, model: unsupportedModel(), inbox: unsupportedInbox(), status: 'idle',
    get ctx() {
      if (scope.ctx === undefined) throw new Error('the Agent fixture has no scope yet')
      return scope.ctx
    },
    followup: () => {}, steer: () => {}, inject: () => {}, send: () => {}, cancel() {},
    runMaintenance: task => task(SIGNAL),
    whenIdle: () => Promise.resolve(),
  }
  scope.ctx = createScope(ctx, value).ctx
  await ctx.agents.register(value)
  return value
}

it('serves the configured endpoint to the tools and keeps the query and reading across a restart', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-alfredgo-weather-loader-'))
  roots.push(root)
  const first = await boot(root)
  const owner = await agent(first)
  const result = await executeToolFixture(first, {
    signal: SIGNAL, callId: brandString<ToolCallId>('call-1'), name: 'weather_set_params', arguments: { city: '杭州' }, agent: owner,
    toolStep: ToolStep.capture(first.tools, owner),
  })
  expect(result.isError).toBe(false)
  expect(requested.at(-1)!.href).toBe(`https://weather.test/weather?city=${encodeURIComponent('杭州')}`)
  const snapshot = await first.weather.snapshot()
  expect(snapshot).toMatchObject({ params: { city: '杭州' }, refreshIntervalMs: 600_000, latest: { params: { city: '杭州' }, data: { city: '杭州' } } })
  await first.fiber.dispose()
  contexts.delete(first)

  const fetches = requested.length
  const second = await boot(root)
  expect(await second.weather.snapshot()).toMatchObject({ params: { city: '杭州' }, latest: { data: { city: '杭州' } } })
  expect(requested).toHaveLength(fetches)
})
