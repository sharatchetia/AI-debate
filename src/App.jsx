import { useState, useEffect, useRef } from 'react'
import { FlaskConical, LibraryBig, Radio, Settings, Clapperboard, X } from 'lucide-react'
import Studio from './Studio'
import Director from './Director'
import { Library } from './Library'
import { request } from './request'
import { TEMPLATES } from './data'
import { Modal, Field, download } from './ui'
let token = ''
const api = (path, body, signal) => request(path, body, signal, token)
function Brand() {
  return (
    <div className="brand">
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <path fill="currentColor" d="M24 1 2 40h9l14-25 10 18H24l-3 7h23L24 1Z" />
        <path fill="currentColor" d="M25 19 13 34h7l-3 10 13-17h-7Z" />
      </svg>
      <b>
        AI <span>ARENA</span>
      </b>
    </div>
  )
}
function read(key, alt) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? alt
  } catch {
    return alt
  }
}
const screens = [
  ['Studio', FlaskConical],
  ['Director', Clapperboard],
  ['Library', LibraryBig],
]
function Private() {
  const [library, update] = useState(null),
    [login, lock] = useState(false),
    [password, pass] = useState('')
  const [view, nav] = useState('Studio'),
    [live, mode] = useState(false),
    [run, set] = useState(null),
    [note, notify] = useState(''),
    [settings, show] = useState(false)
  const [cfg, setCfg] = useState(() => read('arena.draft.v2', Object.values(TEMPLATES)[0]))
  const [busy, wait] = useState(false),
    current = useRef(null),
    launching = useRef(false)
  function error(e) {
    if (e.status === 401) lock(true)
    notify(e.message)
  }
  async function refresh() {
    const data = await api('/library')
    const original = read('arena.cfg', null)
    const old = Object.values(read('arena.templates', {}) || {})
    if (original) old.unshift(original)
    for (const cfg of old.slice(0, 20)) {
      try {
        data.templates.push(await api('/validate', cfg))
      } catch {}
    }
    update(data)
    return data
  }
  async function signIn() {
    try {
      token = (await api('/session', { password })).token
      pass('')
      lock(false)
      notify('')
      const l = await refresh()
      const id = localStorage.getItem('arena.last')
      if (id && l.runs.some((r) => r.id === id)) {
        const r = await api('/runs/' + id)
        set(r)
        if (sessionStorage.page === 'Director') nav('Director')
      }
    } catch (e) {
      error(e)
    }
  }
  useEffect(() => {
    signIn()
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem('arena.draft.v2', JSON.stringify(cfg))
    } catch {
      notify('Browser draft storage full. Save a template.')
    }
  }, [cfg])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => notify(''), 6500)
    return () => clearTimeout(t)
  }, [note])
  function remember(r) {
    set(r)
    localStorage.setItem('arena.last', r.id)
  }
  function change(v) {
    sessionStorage.page = v
    nav(v)
    window.scrollTo(0, 0)
  }
  async function command(cmd, manage = false) {
    const urgent =
      !manage &&
      (['pause', 'stop', 'host', 'interrupt', 'replay'].includes(cmd.kind) ||
        (cmd.kind === 'cue' && !cmd.cue.turn))
    if (current.current && !urgent) return false
    current.current?.abort()
    const ctl = new AbortController()
    current.current = ctl
    wait(true)
    try {
      const data = await api(
        '/runs/' + run.id + (manage ? '/manage' : '/action'),
        { ...cmd, rev: run.rev },
        ctl.signal,
      )
      if (current.current !== ctl) return false
      remember(data)
      return true
    } catch (e) {
      if (!ctl.signal.aborted) {
        error(e)
        try {
          const fresh = await api('/runs/' + run.id)
          if (current.current === ctl) remember(fresh)
        } catch {}
      }
      return false
    } finally {
      if (current.current === ctl) {
        current.current = null
        wait(false)
      }
    }
  }
  async function go(v) {
    if (v === view) return
    if (busy && run) await command({ kind: 'pause' })
    if (v === 'Director' && !run) {
      notify('Launch an experiment from the Studio or open a saved run.')
      v = 'Library'
    }
    if (v === 'Library') await refresh().catch(error)
    change(v)
  }
  async function launch() {
    if (launching.current) return
    if (
      live &&
      [
        ...cfg.contestants.map((c) => c.provider),
        ...(cfg.judge === 'AI judge' ? [cfg.judgeProvider] : []),
      ].some((k) => !library.configured[k])
    ) {
      notify('Check your .env keys or select local Ollama before launching.')
      return
    }
    if (
      live &&
      !confirm('Launch live AI with these providers? Requests may use credits. No calls until you advance.')
    )
      return
    launching.current = true
    try {
      remember(await api('/runs', { cfg, mode: live ? 'live' : 'demo' }))
      change('Director')
    } catch (e) {
      error(e)
    } finally {
      launching.current = false
    }
  }
  async function open(id, draft = false) {
    try {
      const data = await api('/runs/' + id)
      if (draft) {
        setCfg(data.cfg)
        change('Studio')
      } else {
        remember(data)
        change('Director')
      }
    } catch (e) {
      error(e)
    }
  }
  async function manage(id, cmd) {
    try {
      const saved = await api('/runs/' + id)
      const data = await api('/runs/' + id + '/manage', { ...cmd, rev: saved.rev })
      if (cmd.kind === 'delete' && id === run?.id) {
        set(null)
        localStorage.removeItem('arena.last')
      } else if (id === run?.id && data.id === id) remember(data)
      await refresh()
    } catch (e) {
      error(e)
    }
  }
  const active = view === 'Director' ? run.mode === 'live' : live
  return (
    <>
      <header className="topbar">
        <div className="barInner">
          <Brand />
          <nav>
            {screens.map(([v, Icon]) => (
              <button className={view === v ? 'active' : ''} key={v} onClick={() => go(v)}>
                <Icon />
                {v}
              </button>
            ))}
          </nav>
          <div className="row">
            <div className="mode">
              {[
                [false, PlayIcon, 'Demo'],
                [true, Radio, 'Live AI'],
              ].map(([v, Icon, l]) => (
                <button
                  className={active === v ? 'active' : ''}
                  key={l}
                  disabled={view !== 'Studio'}
                  title={view === 'Studio' ? l : 'Change mode in the Studio'}
                  onClick={() => mode(v)}
                >
                  <Icon />
                  {l}
                </button>
              ))}
            </div>
            <button className="icon" aria-label="Settings" onClick={() => show(true)}>
              <Settings />
            </button>
          </div>
        </div>
      </header>
      {note && (
        <div className="toast" role="alert">
          {note}
          <button className="icon" onClick={() => notify('')}>
            <X />
          </button>
        </div>
      )}
      <main>
        {login ? (
          <form
            className="panel stack login"
            onSubmit={(e) => {
              e.preventDefault()
              signIn()
            }}
          >
            <h2>Director sign in</h2>
            <Field label="Password">
              <input type="password" value={password} onChange={(e) => pass(e.target.value)} />
            </Field>
            <button className="primary">Sign in</button>
          </form>
        ) : !library ? (
          <button onClick={signIn}>Connect to server</button>
        ) : view === 'Studio' ? (
          <Studio {...{ cfg, setCfg, launch, live, api, library, notify, refresh }} />
        ) : view === 'Director' && run ? (
          <Director key={run.id} run={run} busy={busy} send={command} manage={(c) => command(c, true)} />
        ) : (
          <Library {...{ library, open, api }} setDraft={(id) => open(id, true)} change={manage} />
        )}
      </main>
      {settings && (
        <Modal title="Studio settings" close={() => show(false)}>
          <b>{library?.protected ? 'Password protected' : 'Local access · no director password'}</b>
          <small>
            Set DIRECTOR_PASSWORD in .env to require sign-in. Live credits depend on your provider account.
          </small>
          {Object.entries(library?.models || {}).map(([k, v]) => (
            <div className="row between" key={k}>
              <b>{k}</b>
              <small>{v}</small>
            </div>
          ))}
          <b>Keyboard shortcuts</b>
          <p>
            Space advances or pauses. I interrupts. P rotates the composition. F toggles fullscreen in the
            Arena window.
          </p>
          <button
            onClick={() => {
              const originals = Object.fromEntries(
                ['arena.cfg', 'arena.live', 'arena.run', 'arena.templates'].map((k) => [k, read(k, null)]),
              )
              download(JSON.stringify(originals, null, 2), 'original-local-private.json')
            }}
          >
            Export original browser data
          </button>
        </Modal>
      )}
    </>
  )
}
function PlayIcon() {
  return <span className="modeDot" />
}
export default Private
