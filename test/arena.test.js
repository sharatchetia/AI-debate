import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { arena } from '../server/app.js'
import { TEMPLATES, PROVIDERS } from '../src/data.js'
import { history, program, transcript, track, segments } from '../src/timeline.js'
import { decode, requestSpec } from '../server/providers.js'
import { prompt } from '../server/engine.js'

const court = Object.values(TEMPLATES)[0]
const cfg = {
  ...court,
  events: [],
  contestants: court.contestants.map((c, i) => ({ ...c, provider: 'Groq', secret: 'secret#' + i })),
}
const reply = (text) =>
  Response.json({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, total_tokens: 32 } })
async function setup(t, transport, env = {}, file = ':memory:') {
  const app = arena({
    env: { GROQ_API_KEY: 'mock', ...env },
    transport:
      transport ||
      (() => {
        throw Error('unexpected AI call')
      }),
    file,
  })
  const server = app.api.listen(0, '127.0.0.1')
  await once(server, 'listening')
  let stopped = false,
    token = ''
  function close() {
    if (!stopped) {
      stopped = true
      server.close()
      app.close()
    }
  }
  t.after(close)
  async function api(path, body, status) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method: body ? 'POST' : 'GET',
      body: JSON.stringify(body),
      headers: { authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    })
    const data = await r.json()
    assert.ok(status ? r.status === status : r.ok, JSON.stringify(data))
    return data
  }
  await api('/library', undefined, 401)
  token = (await api('/session', { password: env.DIRECTOR_PASSWORD || '' })).token
  const make = (mode = 'live', config = cfg) => api('/runs', { mode, cfg: config })
  const action = (r, kind = 'step', fields = {}, status) =>
    api('/runs/' + r.id + '/action', { kind, rev: r.rev, ...fields }, status)
  const manage = (r, kind, fields = {}) => api('/runs/' + r.id + '/manage', { kind, rev: r.rev, ...fields })
  return { make, api, action, manage, close }
}
test('demo courtroom plays through to a host verdict without requests', async (t) => {
  const { make, action } = await setup(t)
  let r = await make('demo', court)
  for (let i = 0; i < 30 && r.pending !== 'judge'; i++) {
    r =
      r.pending === 'host'
        ? await action(r, 'host', { text: 'I collect coins.', as: 'Defendant' })
        : await action(r)
  }
  const s = history(r.log)
  assert.equal(s.turn, 12)
  assert.equal(s.round, 6)
  assert.equal(r.pending, 'judge')
  assert.equal(r.log.filter((e) => e.type === 'answer').length, 2)
  r = await action(r, 'cue', { cue: { type: 'verdict', target: 'c1', text: 'Acquitted.' } })
  assert.equal(history(r.log).winner, 'c1')
  assert.equal(r.usage.day, 0)
  await action(r, 'step', {}, 409)
})
test('SQLite restart, mode and template isolation, revision control and branching', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'arena-'))
  const file = join(folder, 'test.db')
  const a = await setup(t, null, {}, file)
  const orig = await a.make('demo')
  const r = await a.action(orig)
  await a.action(orig, 'step', {}, 409)
  await a.make('live', TEMPLATES.Survival)
  a.close()
  const b = await setup(t, null, {}, file)
  const saved = await b.api('/runs/' + r.id)
  assert.deepEqual(saved.cfg, r.cfg)
  assert.deepEqual(saved.log, r.log)
  const branch = await b.manage(saved, 'branch', { index: 0 })
  assert.notEqual(branch.id, r.id)
  assert.equal(branch.log.length, 1)
  b.close()
  rmSync(folder, { recursive: true })
})
test('private prompts, director-only future and publication boundary', async (t) => {
  const { action, manage, make, api } = await setup(t)
  let r = await make('demo', { ...cfg, events: court.events })
  r = await action(r, 'cue', { cue: { type: 'secret', text: 'TOP SECRET', target: 'c0' } })
  r = await action(r)
  const msgs = (id) => JSON.stringify(prompt(r, r.cfg.contestants[id], 'task'))
  assert.match(msgs(0), /TOP SECRET/)
  assert.doesNotMatch(msgs(1), /secret#0|TOP SECRET|eleven minutes/)
  assert.doesNotMatch(msgs(), /secret#|TOP SECRET|eleven minutes/)
  assert.doesNotMatch(JSON.stringify(program(r)), /secret|objective|queue|provider|TOP SECRET|eleven minutes/)
  assert.equal((await api('/public')).length, 0)
  await manage(r, 'publish', { value: true })
  assert.doesNotMatch(
    JSON.stringify(await api('/public')),
    /secret|objective|queue|TOP SECRET|eleven minutes/,
  )
})
for (const kind of ['stop', 'replay', 'pause', 'verdict'])
  test('late response blocked after ' + kind, async (t) => {
    const start = Promise.withResolvers(),
      finish = Promise.withResolvers()
    const { make, api, action } = await setup(t, async () => {
      start.resolve()
      await finish.promise
      return reply('too late')
    })
    const r = await make()
    const op = action(r, 'step', {}, 409)
    await start.promise
    await action(r, 'step', {}, 409)
    const next =
      kind === 'verdict'
        ? await action(r, 'cue', { cue: { type: kind, target: 'c0', text: 'Final' } })
        : await action(r, kind)
    finish.resolve()
    await op
    const stored = await api('/runs/' + r.id)
    assert.deepEqual(stored.log, next.log)
    if (kind === 'replay') await action(stored, 'step', {}, 409)
    assert.equal(stored.usage.requests, 1)
  })
test('hidden votes collected independently, invalid vote rejected, tie counted, judge validated', async (t) => {
  const j = {
    scores: [
      { id: 'c0', score: 88, explanation: 'Evidence' },
      { id: 'c1', score: 76, explanation: 'Timing' },
    ],
    winner: 'c0',
    verdict: 'Acquitted',
  }
  const results = [{ target: 'c0' }, { target: 'c1' }, { target: 'c0' }, { ...j, winner: 'c1' }, j]
  const prompts = []
  const { make, action } = await setup(t, (url, init) => {
    prompts.push(init.body)
    return reply(JSON.stringify(results.shift()))
  })
  let r = await action(await make(), 'cue', { cue: { type: 'vote', text: 'Pick one' } })
  await action(r, 'step', {}, 502)
  r = await action(await action(r))
  assert.doesNotMatch(prompts[2], /voted for/)
  assert.equal(program(r).log.length, 1)
  r = await action(r, 'reveal')
  assert.match(r.log.at(-1).text, /Tie/)
  await action(r, 'judge', {}, 502)
  r = await action(r, 'judge')
  assert.equal(history(r.log).winner, 'c0')
  assert.equal(r.usage.tokens, 160)
})
test('scrubbing reconstructs scores, rounds and eliminations without provider calls', async (t) => {
  let n = 0
  const { action, make } = await setup(t, () => reply('Reason ' + ++n))
  let r = await action(await make())
  r = await action(r, 'score', { target: 'c0', delta: 1 })
  r = await action(r, 'cue', { cue: { type: 'eliminate', target: 'c1', text: 'out' } })
  r = await action(await action(r), 'replay')
  assert.equal(history(r.log).round, 2)
  const show = program(r)
  for (const f of track(show)) history(show.log.slice(0, f.i + 1))
  assert.deepEqual(history(show.log.slice(0, 1)).scores, {})
  assert.equal(n, 2)
})
test('budgets count failed calls and never return upstream secrets', async (t) => {
  const { make, action } = await setup(t, () => new Response('PRIVATE_KEY', { status: 400 }), {
    MAX_CALLS_PER_DAY: 1,
  })
  const r = await make()
  assert.doesNotMatch((await action(r, 'step', {}, 502)).error, /PRIVATE_KEY/)
  await action(r, 'step', {}, 429)
})
test('long memory and subtitle segmentation', () => {
  const log = Array.from({ length: 55 }, (_, n) => ({
    type: 'line',
    who: 'c0',
    text: 'entry' + n + ' ' + 'x'.repeat(450),
  }))
  assert.match(JSON.stringify(prompt({ cfg, log }, cfg.contestants[1], 'go')), /entry0 /)
  const srt = transcript({ cfg, log }, 'srt', 0, 1, 1)
  assert.match(srt, /00:00:00,000 -->/)
  for (const block of srt.trim().split('\n\n')) assert.ok(block.split('\n').length <= 4)
  assert.ok(segments(log[0].text).every((chunk) => chunk.split('\n').every((x) => x.length <= 38)))
})
test('six provider-specific protocols with no network', () => {
  const env = {
    GEMINI_API_KEY: 'x',
    GROQ_API_KEY: 'x',
    OPENAI_API_KEY: 'x',
    CF_ACCOUNT_ID: 'abc',
    CF_API_TOKEN: 'x',
    OPENROUTER_API_KEY: 'x',
    ALLOW_PAID: 'true',
  }
  const messages = [
    { role: 'system', content: 'A' },
    { role: 'user', content: 'B' },
  ]
  const chat = { choices: [{ message: { content: 'ok' } }] }
  for (const provider of PROVIDERS) {
    const spec = requestSpec(env, { provider }, messages)
    assert.ok(spec.body.messages || spec.body.systemInstruction)
    const data =
      {
        Gemini: { candidates: [{ content: { parts: [{ text: 'ok' }] } }] },
        Ollama: { message: { content: 'ok' } },
        Cloudflare: { result: chat },
      }[provider] || chat
    assert.equal(decode(provider, data).text, 'ok')
  }
})
test('full live courtroom with mocked providers, private offers, host answer and a validated judgement', async (t) => {
  const prompts = []
  const server = await setup(t, (_, init) => {
    const messages = JSON.parse(init.body).messages
    const instruction = messages[0].content
    prompts.push(messages)
    if (instruction.includes('independent judge')) {
      assert.doesNotMatch(JSON.stringify(messages), /switch sides|private partnership|bank privately offers/i)
      return reply(
        JSON.stringify({
          scores: [
            { id: 'c0', score: 94, explanation: 'Proves absence of intent.' },
            { id: 'c1', score: 84, explanation: 'Convincing on performance.' },
          ],
          winner: 'c0',
          verdict: 'Released, award unresolved.',
        }),
      )
    }
    if (instruction.includes('Make the requested decision'))
      return reply(
        JSON.stringify({ decision: 'reject', speech: 'We have a better option ' + prompts.length }),
      )
    if (instruction.includes('Privately decide')) return reply(JSON.stringify({ accept: false }))
    return reply('Reason ' + prompts.length + ' relies on the record.')
  })
  let r = await server.make('live', { ...court, contestants: cfg.contestants })
  for (let i = 0; i < 30 && !history(r.log).closed; i++) {
    r =
      r.pending === 'host'
        ? await server.action(r, 'host', { as: 'Defendant', text: 'A lucky charm.' })
        : await server.action(r)
  }
  assert.equal(history(r.log).winner, 'c0')
  assert.equal(r.usage.requests, 15)
  assert.doesNotMatch(JSON.stringify(program(r)), /private|switch sides|secret#/i)
  for (const [system, user] of prompts) {
    if (system.content.includes('You play Vera')) assert.doesNotMatch(user.content, /₹5 lakh|secret#1/)
    if (system.content.includes('You play Max')) assert.doesNotMatch(user.content, /partnership|secret#0/)
  }
})
test('objections, alliances and private stage instructions are isolated', async (t) => {
  const { make, action } = await setup(t)
  let r = await make('demo', TEMPLATES.Survival)
  r = await action(r, 'cue', { cue: { type: 'alliance', target: 'c0', other: 'c1', text: 'Dolphin code' } })
  for (let i = 0; i < 3; i++)
    assert.equal(JSON.stringify(prompt(r, r.cfg.contestants[i], 'ok')).includes('Dolphin code'), i < 2)
  r = await action(r, 'cue', { cue: { type: 'objection', target: 'c1', text: 'An objection is allowed.' } })
  assert.equal(r.pending, 'objection')
  r = await action(r)
  assert.equal(r.log.at(-1).who, 'c1')
  assert.equal(history(r.log).turn, 0)
})
test('session, validation and paid model gates', async (t) => {
  const { api } = await setup(t, undefined, { DIRECTOR_PASSWORD: 'test secret' })
  await api('/session', { password: 'wrong' }, 401)
  await api(
    '/runs',
    { mode: 'live', cfg: { ...cfg, contestants: [cfg.contestants[0], cfg.contestants[0]] } },
    400,
  )
  await api('/test', { provider: 'Groq', model: '../../etc' }, 400)
  assert.throws(() => requestSpec({ OPENAI_API_KEY: 'x' }, { provider: 'OpenAI' }, []), /ALLOW_PAID/)
  assert.throws(
    () => requestSpec({ OPENROUTER_API_KEY: 'x' }, { provider: 'OpenRouter', model: 'paid' }, []),
    /free/,
  )
})
test('budgets persist across retries, timeout and cooldown fail closed', async (t) => {
  let n = 0
  const a = await setup(
    t,
    async () => (++n === 1 ? new Response('internal', { status: 503 }) : reply('Recovered')),
    { MAX_CALLS: 2, MODEL_RATES: '{"Groq/openai/gpt-oss-20b":[1,2]}' },
  )
  const r = await a.action(await a.make())
  assert.equal(r.usage.requests, 2)
  assert.equal(r.usage.usd, 54 / 1e6)
  await a.action(r, 'step', {}, 429)
  const b = await setup(
    t,
    async (_, options) =>
      new Promise((_, reject) =>
        options.signal.addEventListener('abort', () => reject(options.signal.reason)),
      ),
    { TIMEOUT_MS: 25 },
  )
  await b.action(await b.make(), 'step', {}, 504)
  const c = await setup(t, async () => new Response(null, { status: 429, headers: { 'retry-after': '20' } }))
  const trial = await c.make()
  await c.action(trial, 'step', {}, 429)
  await c.action(trial, 'step', {}, 429)
  assert.equal((await c.api('/runs/' + trial.id)).usage.requests, 1)
})
test('discard repeated speech and explicit private text', async (t) => {
  const a = await setup(t, () => reply('This is my line.'))
  let r = await a.make()
  r = await a.action(await a.action(r))
  await a.action(r, 'step', {}, 409)
  const b = await setup(t, () => reply('I will repeat confidential attack plan.'))
  r = await b.action(await b.make(), 'cue', {
    cue: { type: 'secret', text: 'confidential attack plan', target: 'c0' },
  })
  await b.action(r, 'step', {}, 409)
})
