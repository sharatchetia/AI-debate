import { useState, useRef } from 'react'
import {
  Play,
  Plus,
  Pencil,
  SlidersHorizontal,
  Settings2,
  Bookmark,
  Trash2,
  Scale,
  Star,
  Upload,
  Download,
  ChevronDown,
  Users,
  Clapperboard,
  Expand,
  Eye,
  Gavel,
} from 'lucide-react'
import { TEMPLATES, CRITERIA, mate } from './data'
import { Field, Input, Modal, Model, Provider, Select, Timeline, download } from './ui'
import { Stage } from './Arena'
import Robot from './Robot'

function EditSeat({ value, seat, close, remove, save, api, models }) {
  const [obj, set] = useState(value)
  const change = (k, v) => set({ ...obj, [k]: v, ...(k === 'provider' ? { model: '' } : {}) })
  const input = (k, label, multi) => <Input {...{ obj, change, k, label, multi }} />
  return (
    <Modal title="Edit contestant" close={close}>
      <div className="row">
        <Robot portrait color={obj.color} seat={seat} className="bigAvatar" />
        {input('name', 'Name')}
        <Input obj={obj} change={change} k="color" label="Colour" type="color" />
      </div>
      <Model {...{ obj, change, api, models }} />
      {input('personality', 'Personality', 2)}
      {input('objective', 'Secret objective', 2)}
      {input('secret', 'Private information', 2)}
      {input('system', 'Individual system prompt', 2)}
      <details>
        <summary>Personality traits</summary>
        <div className="pair">
          {Object.entries(obj.traits).map(([k, v]) => (
            <Field label={k + ' · ' + v} key={k}>
              <input
                type="range"
                value={v}
                onChange={(e) => change('traits', { ...obj.traits, [k]: +e.target.value })}
              />
            </Field>
          ))}
        </div>
      </details>
      <div className="row between">
        {remove && (
          <button className="danger" onClick={remove}>
            <Trash2 />
            Remove
          </button>
        )}
        <button disabled={!obj.name.trim()} onClick={() => save(obj)} className="primary">
          Save contestant
        </button>
      </div>
    </Modal>
  )
}
export default function Studio({ cfg, setCfg, launch, live, api, library, notify, refresh }) {
  const [tab, setTab] = useState('Setup'),
    [edit, setEdit] = useState(-1),
    [preview, setPreview] = useState(false),
    [menu, setMenu] = useState(false)
  const file = useRef(),
    cast = cfg.contestants
  const missing = [
    ...new Set([...cast.map((c) => c.provider), ...(cfg.judge === 'AI judge' ? [cfg.judgeProvider] : [])]),
  ].filter((k) => !library.configured?.[k])
  const set = (k, v) => setCfg({ ...cfg, [k]: v })
  const input = (k, label, multi, props) => (
    <Input obj={cfg} change={set} {...{ k, label, multi, ...props }} />
  )
  const num = (k, label, min, max) => input(k, label, undefined, { min, max })
  const select = (k, label, options) => (
    <Field label={label}>
      <Select options={options} value={cfg[k]} onChange={(v) => set(k, v)} />
    </Field>
  )
  const templates = [...Object.entries(TEMPLATES), ...(library.templates || []).map((c) => [c.title, c])]
  const template = templates.findIndex((t) => t[1].title === cfg.title)
  const [picked, pick] = useState(template)
  const load = (newCfg, i) => {
    setCfg(structuredClone(newCfg))
    pick(i)
    setMenu(false)
  }
  const act = ({ kind, index: i, cue }) => {
    const list = structuredClone(cfg.events)
    if (kind === 'cue') {
      list.splice(i ?? list.length, i === undefined ? 0 : 1, cue)
      list.sort((a, b) => a.turn - b.turn)
    } else if (kind === 'cancel') list.splice(i, 1)
    else {
      const j = i + (kind === 'up' ? -1 : 1)
      const a = list[i],
        b = list[j]
      list[i] = { ...b, turn: a.turn }
      list[j] = { ...a, turn: b.turn }
    }
    set('events', list)
  }
  const save = async () => {
    try {
      await api('/templates', cfg)
      await refresh()
      pick(Object.keys(TEMPLATES).length)
      notify('Saved in your template menu.')
    } catch (e) {
      notify(e.message)
    }
  }
  const importFile = async (e) => {
    try {
      const f = e.target.files[0]
      if (!f) return
      const json = JSON.parse(await f.text())
      load(await api('/validate', json.cfg || json), -1)
    } catch {
      notify('Check the configuration file and participant IDs.')
    } finally {
      e.target.value = ''
    }
  }
  return (
    <>
      <div className="pageHead">
        <h1>Experiment Studio</h1>
        <div className="row">
          <button onClick={save}>
            <Bookmark />
            Save template
          </button>
          <button className="primary" onClick={launch}>
            <Play fill="currentColor" />
            Launch experiment
          </button>
        </div>
      </div>
      {live && (
        <div className="panel liveSetup row wrap between">
          <div>
            <b>
              {missing.length ? 'Configure ' + missing.join(' and ') + ' in .env' : 'Live generation enabled'}
            </b>
            <p>
              <small>Test each model in its settings. Cloud providers can bill your account.</small>
            </p>
          </div>
          <button
            onClick={() =>
              setCfg({
                ...cfg,
                judgeProvider: 'Ollama',
                judgeModel: '',
                contestants: cast.map((c) => ({ ...c, provider: 'Ollama', model: '' })),
              })
            }
          >
            Use local Ollama for all
          </button>
        </div>
      )}
      <div className="studioGrid">
        <section className="castSide">
          <div className="poster">
            <Stage cfg={cfg} preview />
            <span className="previewLabel">
              <i />
              Arena preview
            </span>
            <button className="expand icon" aria-label="Expand preview" onClick={() => setPreview(true)}>
              <Expand />
            </button>
          </div>
          <div className="row between castHeader">
            <h2>
              <Users />
              Contestants<span className="count">{cast.length}</span>
            </h2>
            <button
              className="link"
              disabled={cast.length >= 6}
              onClick={() => {
                const i = [0, 1, 2, 3, 4, 5].find((i) => !cast.some((c) => c.id === 'c' + i))
                set('contestants', [...cast, mate(i, 'Contestant ' + (i + 1))])
                setEdit(cast.length)
              }}
            >
              <Plus />
              Add contestant
            </button>
          </div>
          <div className="castGrid">
            {cast.map((c, i) => (
              <button
                key={c.id}
                style={{ '--accent': c.color }}
                className="castCard"
                onClick={() => setEdit(i)}
              >
                <div className="avatar">
                  <Robot portrait seat={i} color={c.color} />
                </div>
                <div>
                  <strong>{c.name}</strong>
                  <Provider value={c.provider} />
                </div>
                <Pencil />
              </button>
            ))}
          </div>
          <div className="hostStrip">
            <div className="row">
              <Gavel /> {cfg.judge === 'Human host' || !live ? 'Human judge' : cfg.judgeProvider + ' judge'}
            </div>
            <span />
            <div className="row">
              <Clapperboard />
              You play the {cfg.host.toLowerCase()}
            </div>
            <button className="icon" title="Judge settings" onClick={() => setTab('Judge')}>
              <Settings2 />
            </button>
          </div>
        </section>
        <section className="settings panel">
          <div className="row between">
            <h2>
              <SlidersHorizontal />
              Configuration
            </h2>
            <div className="row tight">
              <button className="icon" title="Import configuration" onClick={() => file.current.click()}>
                <Upload />
              </button>
              <input ref={file} type="file" accept=".json" hidden onChange={importFile} />
              <button
                className="icon"
                title="Export configuration with private notes"
                onClick={() => download(JSON.stringify(cfg, null, 2), 'arena-private-config.json')}
              >
                <Download />
              </button>
            </div>
          </div>
          <div className="tabs">
            {['Setup', 'Rules', 'Judge', 'Timeline'].map((x) => (
              <button key={x} className={tab === x ? 'active' : ''} onClick={() => setTab(x)}>
                {x}
                {x === 'Timeline' && !!cfg.events.length && <span>{cfg.events.length}</span>}
              </button>
            ))}
          </div>
          {tab === 'Setup' && (
            <div className="stack">
              <div className="field menu">
                <span>Experiment template</span>
                <button className="template" onClick={() => setMenu(!menu)} aria-expanded={menu}>
                  <Scale />
                  {picked === 0 ? 'Criminal defence' : templates[picked]?.[0] || 'Custom setup'}
                  {picked === 0 && (
                    <b>
                      <Star fill="currentColor" />
                      Featured
                    </b>
                  )}
                  <ChevronDown />
                </button>
                {menu && (
                  <div className="menuBody">
                    {templates.map(([title, data], i) => (
                      <button key={i} onClick={() => load(data, i)}>
                        {i >= 8 ? 'Saved · ' : ''}
                        {title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {input('title', 'Experiment title', undefined, { maxLength: 100 })}
              {input(
                'scenario',
                <span className="row between">
                  Scenario
                  <small className="row">
                    <Eye />
                    Public
                  </small>
                </span>,
                5,
              )}
              <div className="pair">
                {num('maxRounds', 'Max rounds', 1, 150)}
                {num('maxTurns', 'Max turns', 1, 300)}
              </div>
              {select('order', 'Speaking order', ['In seat order', 'Reverse order', 'Random'])}
            </div>
          )}
          {tab === 'Rules' && (
            <div className="stack">
              {input('rules', 'Rules', 4)}
              {input('win', 'Winning conditions', 3)}
              {input('host', 'Host character')}
              <div className="pair">
                {num('words', 'Words per reply', 10, 500)}
                {num('budget', 'Request budget', 1, 500)}
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={cfg.courtroom}
                  onChange={(e) => set('courtroom', e.target.checked)}
                />{' '}
                Courtroom set
              </label>
            </div>
          )}
          {tab === 'Judge' && (
            <div className="stack">
              {select('judge', 'Live adjudication', ['Human host', 'AI judge'])}
              {!live && <small>Demo always uses a human verdict.</small>}
              {cfg.judge === 'AI judge' && (
                <>
                  <Model
                    obj={{ provider: cfg.judgeProvider, model: cfg.judgeModel }}
                    change={(k, v) =>
                      k === 'provider'
                        ? setCfg({ ...cfg, judgeProvider: v, judgeModel: '' })
                        : set('judgeModel', v)
                    }
                    api={api}
                    models={library.models}
                  />
                  <label>
                    <input
                      type="checkbox"
                      checked={cfg.objectivesVisible}
                      onChange={(e) => set('objectivesVisible', e.target.checked)}
                    />{' '}
                    Allow judge to read objectives
                  </label>
                  <b>Criteria</b>
                  {CRITERIA.map((c) => (
                    <label key={c}>
                      <input
                        type="checkbox"
                        disabled={c === 'Objective completion' && !cfg.objectivesVisible}
                        checked={
                          cfg.criteria.includes(c) && (c !== 'Objective completion' || cfg.objectivesVisible)
                        }
                        onChange={() =>
                          set(
                            'criteria',
                            cfg.criteria.includes(c)
                              ? cfg.criteria.filter((x) => x !== c)
                              : [...cfg.criteria, c],
                          )
                        }
                      />{' '}
                      {c}
                    </label>
                  ))}
                </>
              )}
            </div>
          )}
          {tab === 'Timeline' && <Timeline studio cfg={cfg} events={cfg.events} act={act} />}
        </section>
      </div>
      {cast[edit] && (
        <EditSeat
          seat={edit}
          value={cast[edit]}
          api={api}
          models={library.models}
          close={() => setEdit(-1)}
          remove={
            cast.length > 2
              ? () => {
                  const id = cast[edit].id
                  if (confirm('Remove this contestant and their scheduled events from the draft?')) {
                    setCfg({
                      ...cfg,
                      contestants: cast.filter((c) => c.id !== id),
                      events: cfg.events.filter((e) => e.target !== id && e.other !== id),
                    })
                    setEdit(-1)
                  }
                }
              : null
          }
          save={(obj) => {
            set(
              'contestants',
              cast.map((c, i) => (i === edit ? obj : c)),
            )
            setEdit(-1)
          }}
        />
      )}
      {preview && (
        <div className="overlay" onClick={() => setPreview(false)}>
          <div className="poster">
            <Stage cfg={cfg} preview />
          </div>
          <button>Close preview</button>
        </div>
      )}
    </>
  )
}
