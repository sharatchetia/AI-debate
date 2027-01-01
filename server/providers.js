import { setTimeout as wait } from 'node:timers/promises'
import { MODELS } from '../src/data.js'
import { Fault, check, connection, parse } from './schema.js'
const prefixes = {
  Gemini: 'GEMINI',
  Groq: 'GROQ',
  OpenRouter: 'OPENROUTER',
  Cloudflare: 'CF',
  OpenAI: 'OPENAI',
  Ollama: 'OLLAMA',
}
export function resolve(env, { provider, model }) {
  return parse(connection, {
    provider,
    model: model || env[prefixes[provider] + '_MODEL'] || MODELS[provider],
  })
}
export function requestSpec(env, option, messages) {
  const { provider: p, model } = resolve(env, option)
  const key = env[prefixes[p] + '_API_KEY']
  const headers = { 'Content-Type': 'application/json' }
  const body = { model, messages, max_completion_tokens: 2048, stream: false }
  if (p === 'Ollama') {
    check(!/cloud/i.test(model), 'Choose a local Ollama model.')
    return {
      url: 'http://127.0.0.1:11434/api/chat',
      headers,
      body: { model, messages, stream: false, options: { num_predict: 2048 } },
    }
  }
  if (p === 'Cloudflare') {
    check(
      env.CF_API_TOKEN &&
        /^[a-z0-9]+$/i.test(env.CF_ACCOUNT_ID || '') &&
        /^@[\w-]+\/[\w-]+\/[\w.-]+$/.test(model),
      'Check Cloudflare credentials and model in .env.',
    )
    headers.Authorization = 'Bearer ' + env.CF_API_TOKEN
    return {
      url: `https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/ai/run/${model}`,
      headers,
      body: { messages, max_completion_tokens: 2048, stream: false },
    }
  }
  check(key, 'Set ' + prefixes[p] + '_API_KEY in .env and restart the server.')
  if (p === 'Gemini') {
    headers['x-goog-api-key'] = key
    return {
      url:
        'https://generativelanguage.googleapis.com/v1beta/models/' +
        encodeURIComponent(model) +
        ':generateContent',
      headers,
      body: {
        systemInstruction: { parts: [{ text: messages[0].content }] },
        contents: [{ role: 'user', parts: [{ text: messages[1].content }] }],
        generationConfig: { maxOutputTokens: 4096 },
      },
    }
  }
  headers.Authorization = 'Bearer ' + key
  if (p === 'OpenRouter') {
    check(
      model === 'openrouter/free' || model.endsWith(':free') || env.ALLOW_PAID === 'true',
      'Only free OpenRouter IDs are enabled. Paid models require ALLOW_PAID=true.',
    )
    delete body.max_completion_tokens
    body.max_tokens = 2048
    body.provider = { allow_fallbacks: false }
  }
  if (p === 'OpenAI') check(env.ALLOW_PAID === 'true', 'OpenAI requires explicit ALLOW_PAID=true in .env.')
  if (p === 'Groq' && model.startsWith('openai/gpt-oss')) body.reasoning_effort = 'low'
  return {
    url:
      {
        Groq: 'https://api.groq.com/openai/v1',
        OpenRouter: 'https://openrouter.ai/api/v1',
        OpenAI: 'https://api.openai.com/v1',
      }[p] + '/chat/completions',
    headers,
    body,
  }
}
export function decode(provider, data) {
  const result = provider === 'Cloudflare' ? data?.result : data
  const usage = result?.usage || {}
  const meta = result?.usageMetadata
  const text =
    provider === 'Gemini'
      ? result?.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text)
          .join('')
      : provider === 'Ollama'
        ? result?.message?.content
        : (result?.choices?.[0]?.message?.content ?? (provider === 'Cloudflare' ? result?.response : null))
  check(
    typeof text === 'string' && text.trim() && text.length <= 24000,
    'No usable reply from ' + provider + '. Check the selected model.',
    502,
  )
  const input = Number(usage.prompt_tokens ?? meta?.promptTokenCount ?? result.prompt_eval_count ?? 0)
  const total = Number(
    usage.total_tokens ??
      meta?.totalTokenCount ??
      input + Number(usage.completion_tokens ?? result.eval_count ?? 0),
  )
  return {
    text: text.trim(),
    input,
    total,
    model: typeof result.model === 'string' ? result.model.slice(0, 140) : undefined,
  }
}
function price(env, model, provider, reply) {
  if (
    provider === 'Ollama' ||
    (provider === 'OpenRouter' && (model === 'openrouter/free' || model.endsWith(':free')))
  )
    return 0
  let rates
  try {
    rates = JSON.parse(env.MODEL_RATES || '{}')?.[provider + '/' + model]
  } catch {
    return null
  }
  if (
    !Array.isArray(rates) ||
    rates.length !== 2 ||
    rates.some((x) => !Number.isFinite(x) || x < 0) ||
    !reply.total
  )
    return null
  return (reply.input * rates[0] + (reply.total - reply.input) * rates[1]) / 1e6
}
export const cap = (v, def) =>
  v === undefined || v === '' ? def : Number.isSafeInteger(+v) && +v >= 0 ? +v : 0
export function gateway(env, db, transport = fetch) {
  const cooldown = new Map()
  const count = (sql, v) => db.prepare('SELECT COUNT(*) n FROM calls WHERE ' + sql).get(v).n
  const day = () => count('at > ?', Date.now() - 864e5)
  const daily = cap(env.MAX_CALLS_PER_DAY, 200)
  function usage(id, budget) {
    return {
      ...db
        .prepare(
          'SELECT COUNT(*) requests,coalesce(sum(tokens),0) tokens,coalesce(sum(usd),0) usd,count(*)-count(usd) unknown FROM calls WHERE run=?',
        )
        .get(id),
      limit: Math.min(budget, cap(env.MAX_CALLS, 40)),
      day: day(),
      daily,
    }
  }
  async function ask(run, option, messages, signal) {
    const { provider, model } = resolve(env, option)
    const spec = requestSpec(env, option, messages)
    const maxAttempts = run.id === 'probe' ? 1 : 3
    for (let i = 0; i < maxAttempts; i++) {
      signal.throwIfAborted()
      const hold = (cooldown.get(provider) || 0) - Date.now()
      check(hold <= 0, provider + ' is cooling down. Wait ' + Math.ceil(hold / 1000) + 's.', 429)
      const stats = usage(run.id, run.cfg.budget)
      check(
        stats.requests < stats.limit && stats.day < daily,
        'Request budget reached. Check run and daily limits.',
        429,
      )
      const row = db.prepare('INSERT INTO calls(run,at,tokens) VALUES(?,?,0)').run(run.id, Date.now())
      const timeout = AbortSignal.timeout(Math.min(180000, cap(env.TIMEOUT_MS, 60000)))
      try {
        const r = await transport(spec.url, {
          method: 'POST',
          redirect: 'error',
          headers: spec.headers,
          body: JSON.stringify(spec.body),
          signal: AbortSignal.any([signal, timeout]),
        })
        signal.throwIfAborted()
        if (r.ok) {
          let data
          try {
            data = await r.json()
          } catch {
            throw new Fault(provider + ' returned an incomplete response.', 502)
          }
          const reply = decode(provider, data)
          db.prepare('UPDATE calls SET tokens=?, usd=? WHERE rowid=?').run(
            reply.total,
            price(env, model, provider, reply),
            row.lastInsertRowid,
          )
          signal.throwIfAborted()
          return { ...reply, model: reply.model || model }
        }
        if (r.status === 429) {
          const after = r.headers.get('retry-after')
          const ms = Math.max(800 * 2 ** i, Number(after) * 1000 || Date.parse(after) - Date.now() || 0)
          cooldown.set(provider, Date.now() + ms)
          if (ms > 5000 || i === maxAttempts - 1)
            throw new Fault(provider + ' rate limited. Retry in ' + Math.ceil(ms / 1000) + 's.', 429)
          await wait(ms + 10, null, { signal })
          continue
        }
        if (r.status < 500 || i === maxAttempts - 1)
          throw new Fault(provider + ' request failed (HTTP ' + r.status + '). Check model and access.', 502)
      } catch (error) {
        if (signal.aborted) throw new Fault('Generation interrupted.', 409)
        if (error instanceof Fault) throw error
        if (timeout.aborted) throw new Fault(provider + ' timed out. Generation paused.', 504)
        if (i === maxAttempts - 1 || error instanceof SyntaxError)
          throw new Fault('Could not read a reply from ' + provider + '.', 502)
      }
      await wait(650 * 2 ** i, null, { signal })
    }
  }
  return { ask, usage }
}
