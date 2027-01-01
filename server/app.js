import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'
import { program, history } from '../src/timeline.js'
import { MODELS } from '../src/data.js'
import { execute, pending } from './engine.js'
import {
  action,
  management,
  create,
  config,
  connection,
  check,
  parse,
  Fault,
  str,
  num,
  seat,
} from './schema.js'
import { gateway, resolve } from './providers.js'

export function arena({ env = process.env, file = env.ARENA_DB || 'arena.db', transport } = {}) {
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, data TEXT, updated INTEGER);
    CREATE TABLE IF NOT EXISTS calls(run TEXT, at INTEGER, tokens INTEGER);
    CREATE INDEX IF NOT EXISTS idx_calls_run ON calls(run);
    CREATE INDEX IF NOT EXISTS idx_calls_at ON calls(at);
    CREATE TABLE IF NOT EXISTS episodes(id TEXT PRIMARY KEY,rev INTEGER,body TEXT,updated INTEGER,snapshot TEXT,deleted INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS votes(run TEXT,voter TEXT,seat TEXT,PRIMARY KEY(run,voter));
    CREATE TABLE IF NOT EXISTS ideas(text TEXT,at INTEGER);
    CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY,body TEXT);`)
  if (
    !db
      .prepare('PRAGMA table_info(calls)')
      .all()
      .some((x) => x.name === 'usd')
  )
    db.exec('ALTER TABLE calls ADD COLUMN usd REAL')
  const { ask, usage } = gateway(env, db, transport)
  const api = express()
  const sessions = new Map(),
    limits = new Map(),
    busy = new Map()
  const auth = env.DIRECTOR_PASSWORD || ''
  const models = Object.fromEntries(
    Object.keys(MODELS).map((provider) => [provider, resolve(env, { provider }).model]),
  )
  const configured = {
    Gemini: !!env.GEMINI_API_KEY,
    Groq: !!env.GROQ_API_KEY,
    Cloudflare: !!(env.CF_API_TOKEN && env.CF_ACCOUNT_ID),
    OpenRouter: !!env.OPENROUTER_API_KEY,
    OpenAI: !!env.OPENAI_API_KEY && env.ALLOW_PAID === 'true',
    Ollama: true,
  }
  const route = (fn) => (req, res, next) =>
    Promise.resolve()
      .then(() => fn(req, res))
      .catch(next)
  function rate(req, bucket, max) {
    const k = bucket + req.ip
    if (!limits.has(k) || limits.get(k).until < Date.now()) limits.set(k, { n: 0, until: Date.now() + 60000 })
    check(++limits.get(k).n <= max, 'Too many requests. Wait a minute.', 429)
  }
  api.disable('x-powered-by')
  api.use(
    (req, res, next) => {
      res.set({
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': 'no-referrer',
      })
      const host = req.headers.host
      check(/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host), 'Local access only.', 403)
      check(
        !req.headers.origin ||
          req.headers.origin === 'http://' + host ||
          req.headers.origin === 'https://' + host,
        'Invalid origin.',
        403,
      )
      check(
        !req.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(req.headers['sec-fetch-site']),
        'Invalid request.',
        403,
      )
      rate(req, 'api', 180)
      if (req.method !== 'GET') check(req.is('application/json'), 'JSON required.', 415)
      next()
    },
    express.json({ limit: '1mb' }),
  )
  function get(id) {
    const row = db.prepare('SELECT body FROM episodes WHERE id=? AND deleted=0').get(id)
    check(row, 'Experiment not found.', 404)
    return JSON.parse(row.body)
  }
  function put(r) {
    db.prepare('INSERT INTO episodes(id,rev,body,updated) VALUES(?,?,?,?)').run(
      r.id,
      r.rev,
      JSON.stringify(r),
      Date.now(),
    )
    return r
  }
  const view = (r) => {
    const { checkpoints, ...data } = r
    return { ...data, pending: pending(r), usage: usage(r.id, r.cfg.budget) }
  }
  function save(r, deleted = false, snapshot = undefined) {
    const old = r.rev++
    const result = db
      .prepare(
        'UPDATE episodes SET rev=?,body=?,updated=?,deleted=?,snapshot=CASE WHEN ? THEN ? ELSE snapshot END WHERE id=? AND rev=? AND deleted=0',
      )
      .run(
        r.rev,
        JSON.stringify(r),
        Date.now(),
        +deleted,
        +(snapshot !== undefined),
        snapshot ?? null,
        r.id,
        old,
      )
    check(result.changes, 'Run changed. Refresh before trying again.', 409)
    return view(r)
  }
  function make(cfg, mode) {
    if (mode === 'live') {
      for (const c of cfg.contestants) c.model = resolve(env, c).model
      cfg.judgeModel = resolve(env, { provider: cfg.judgeProvider, model: cfg.judgeModel }).model
    }
    return {
      id: randomUUID(),
      title: cfg.title,
      mode,
      cfg,
      queue: structuredClone(cfg.events).sort((a, b) => a.turn - b.turn),
      log: [],
      rev: 0,
      tags: {},
      clips: [],
      replay: false,
    }
  }
  function library() {
    return db
      .prepare(
        `SELECT id,updated,snapshot IS NOT NULL AS published, json_extract(body,'$.title') title,json_extract(body,'$.mode') mode,json_extract(body,'$.parent') parent,json_array_length(body,'$.log') size,json_extract(body,'$.log[#-1].type') last FROM episodes WHERE deleted=0 ORDER BY updated DESC`,
      )
      .all()
  }
  const published = (id) => {
    const row = db.prepare('SELECT snapshot FROM episodes WHERE id=? AND deleted=0').get(id)
    check(row?.snapshot, 'Replay unavailable.', 404)
    return JSON.parse(row.snapshot)
  }
  api.get('/public', (_, res) =>
    res.json(
      db
        .prepare(
          'SELECT id,snapshot FROM episodes WHERE snapshot IS NOT NULL AND deleted=0 ORDER BY updated DESC',
        )
        .all()
        .map((row) => {
          const data = JSON.parse(row.snapshot)
          const votes = db.prepare('SELECT seat,count(*) n FROM votes WHERE run=? GROUP BY seat').all(row.id)
          return { ...data, id: row.id, votes: Object.fromEntries(votes.map((x) => [x.seat, x.n])) }
        }),
    ),
  )
  api.post('/public/vote', (req, res) => {
    rate(req, 'vote', 10)
    const { id, voter, target } = parse(z.object({ id: z.uuid(), voter: z.uuid(), target: seat }), req.body)
    check(
      published(id).cfg.contestants.some((c) => c.id === target),
      'Unknown contestant.',
    )
    db.prepare('INSERT OR REPLACE INTO votes VALUES(?,?,?)').run(id, voter, target)
    res.json({ ok: true })
  })
  api.post('/public/suggest', (req, res) => {
    rate(req, 'idea', 3)
    db.prepare('INSERT INTO ideas VALUES(?,?)').run(parse(str(500), req.body?.text), Date.now())
    res.json({ ok: true })
  })
  api.use((req, res, next) => {
    check(env.AUDIENCE_ONLY !== 'true', 'Director disabled.', 403)
    next()
  })
  api.post('/session', (req, res) => {
    rate(req, 'login', 12)
    const { password } = parse(z.object({ password: z.string().max(512) }), req.body)
    const a = Buffer.from(auth),
      b = Buffer.from(password)
    check(a.length === b.length && timingSafeEqual(a, b), 'Director password required.', 401)
    const token = randomUUID()
    for (const [key, end] of sessions) if (end < Date.now()) sessions.delete(key)
    sessions.set(token, Date.now() + 43200000)
    res.json({ token })
  })
  api.use((req, res, next) => {
    const token = req.get('authorization')?.match(/^Bearer (.*)$/)?.[1]
    check(sessions.get(token) > Date.now(), 'Sign in to the director.', 401)
    next()
  })
  api.get('/library', (_, res) =>
    res.json({
      models,
      configured,
      runs: library(),
      protected: !!auth,
      ideas: db.prepare('SELECT text,at FROM ideas ORDER BY at DESC LIMIT 100').all(),
      legacy: db.prepare('SELECT id,updated FROM runs').all(),
      templates: db
        .prepare('SELECT body FROM templates ORDER BY rowid DESC')
        .all()
        .map((x) => JSON.parse(x.body)),
    }),
  )
  api.post('/legacy', (req, res) => {
    const row = db.prepare('SELECT data FROM runs WHERE id=?').get(parse(str(128), req.body.id))
    check(row, 'Unknown archive.', 404)
    res.type('json').send(row.data)
  })
  api.post('/templates', (req, res) => {
    const cfg = parse(config, req.body)
    db.prepare('INSERT INTO templates VALUES(?,?)').run(randomUUID(), JSON.stringify(cfg))
    res.json(cfg)
  })
  api.post('/validate', (req, res) => res.json(parse(config, req.body)))
  api.post(
    '/test',
    route(async (req, res) => {
      rate(req, 'probe', 6)
      const option = parse(connection, req.body)
      const reply = await ask(
        { id: 'probe', cfg: { budget: Number.MAX_SAFE_INTEGER } },
        option,
        [
          { role: 'system', content: 'Reply OK only.' },
          { role: 'user', content: 'Test.' },
        ],
        AbortSignal.timeout(90000),
      )
      res.json({ model: reply.model || resolve(env, option).model, tokens: reply.total })
    }),
  )
  api.post('/runs', (req, res) => {
    const { cfg, mode } = parse(create, req.body)
    res.status(201).json(view(put(make(cfg, mode))))
  })
  api.get('/runs/:id', (req, res) => res.json(view(get(req.params.id))))
  api.post('/runs/:id/manage', (req, res) => {
    const cmd = parse(management, req.body)
    const r = get(req.params.id)
    check(req.body.rev === r.rev, 'Outdated version. Refresh the run.', 409)
    const pub = program(r)
    const { kind, index } = cmd
    if (kind === 'duplicate' || kind === 'branch') {
      const copy = make(r.cfg, r.mode)
      copy.title = r.title.slice(0, 82) + (kind === 'branch' ? ' · Alternate' : ' · Copy')
      if (kind === 'branch') {
        check(pub.log[index], 'Choose an existing scene.')
        copy.parent = r.id
        let i = -1
        const end = r.log.findIndex((e) => !e.private && ++i === index)
        copy.log = r.log.slice(0, end + 1)
        check(!history(copy.log).closed, 'Branch before the ending.')
        copy.branchAt = index
        copy.checkpoints = (r.checkpoints || []).filter((c) => c.at <= end + 1)
        copy.queue =
          copy.checkpoints.at(-1)?.events ?? copy.queue.filter((e) => e.turn > history(copy.log).turn + 1)
      }
      return res.json(view(put(copy)))
    }
    check(!busy.has(r.id) || kind === 'delete', 'Pause generation first.', 409)
    if (kind === 'delete') {
      busy.get(r.id)?.abort()
      save(r, true, null)
      return res.json({ ok: true })
    }
    if (kind === 'rename') r.title = cmd.title
    if (kind === 'tag') {
      check(r.log[index], 'Unknown moment.')
      const tags = r.tags[index] || []
      r.tags[index] = tags.includes(cmd.tag) ? tags.filter((t) => t !== cmd.tag) : [...tags, cmd.tag]
    }
    if (kind === 'clip') {
      check(cmd.from <= cmd.to && pub.log[cmd.to] && r.clips.length < 300, 'Check clip range.')
      r.clips.push({ from: cmd.from, to: cmd.to, title: cmd.title })
    }
    if (kind === 'unclip') r.clips.splice(index, 1)
    if (kind === 'publish') {
      check(!cmd.value || pub.log.length, 'Record a scene before publishing.')
      const parent =
        r.parent &&
        db.prepare('SELECT id FROM episodes WHERE id=? AND snapshot IS NOT NULL').get(r.parent)?.id
      return res.json(
        save(
          r,
          false,
          cmd.value ? JSON.stringify({ ...pub, title: r.title, parent, branchAt: r.branchAt }) : null,
        ),
      )
    }
    res.json(save(r))
  })
  api.post(
    '/runs/:id/action',
    route(async (req, res) => {
      const cmd = parse(action, req.body)
      const r = get(req.params.id)
      check(parse(num(0, 1e9), req.body.rev) === r.rev, 'Outdated version. Refresh the run.', 409)
      const current = busy.get(r.id)
      if (current) {
        check(
          ['pause', 'replay', 'stop', 'interrupt', 'host'].includes(cmd.kind) ||
            (cmd.kind === 'cue' && !cmd.cue.turn),
          'Another action is pending.',
          409,
        )
        current.abort()
      }
      const controller = new AbortController()
      busy.set(r.id, controller)
      res.on('close', () => {
        if (!res.writableEnded) controller.abort()
      })
      try {
        const prior = JSON.stringify(r.queue)
        await execute(r, cmd, ask, controller.signal)
        if (prior !== JSON.stringify(r.queue)) {
          r.checkpoints ??= []
          if (r.checkpoints.at(-1)?.at === r.log.length) r.checkpoints.pop()
          r.checkpoints.push({ at: r.log.length, events: r.queue })
        }
        check(!controller.signal.aborted && busy.get(r.id) === controller, 'Cancelled.', 409)
        res.json(save(r))
      } finally {
        if (busy.get(r.id) === controller) busy.delete(r.id)
      }
    }),
  )
  api.use((_, res) => res.status(404).json({ error: 'Unknown endpoint.' }))
  api.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof Fault) return res.status(err.status).json({ error: err.message })
    if (err instanceof SyntaxError || err.type === 'entity.too.large')
      return res.status(400).json({ error: 'Invalid JSON or request size.' })
    res.status(500).json({ error: 'Action failed. Check server configuration or refresh.' })
  })
  return {
    api,
    close() {
      for (const c of busy.values()) c.abort()
      db.close()
    },
  }
}
