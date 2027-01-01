import { useState, useEffect, useRef } from 'react'
import {
  X,
  ChevronDown,
  PlugZap,
  Pencil,
  Trash2,
  ArrowUp,
  ArrowDown,
  Play,
  Plus,
  LockKeyhole,
} from 'lucide-react'
import { EVENTS, PROVIDERS, MODELS } from './data'
import { label, nameOf } from './timeline'
export function download(data, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: 'text/plain;charset=utf-8' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function Modal({ title, close, children }) {
  const ref = useRef()
  useEffect(() => {
    const d = ref.current
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <div className="row between">
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export const Field = ({ label, children }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
)
export const Select = ({ value, onChange, options, children, ...props }) => (
  <div className="select">
    <select {...props} value={value} onChange={(e) => onChange(e.target.value)}>
      {options?.map((x) => (
        <option key={x}>{x}</option>
      ))}
      {children}
    </select>
    <ChevronDown size={15} />
  </div>
)
export function Input({ obj, change, k, label, multi, min, max, type = 'text', ...props }) {
  const Tag = multi ? 'textarea' : 'input'
  return (
    <Field label={label}>
      <Tag
        value={obj[k] ?? ''}
        rows={multi}
        min={min}
        max={max}
        type={min !== undefined ? 'number' : type}
        onChange={(e) =>
          change(
            k,
            min !== undefined ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value,
          )
        }
        {...props}
      />
    </Field>
  )
}
export function Provider({ value }) {
  return (
    <span className="provider">
      {value === 'Gemini' ? (
        <svg viewBox="0 0 20 20">
          <defs>
            <linearGradient id="gem" gradientTransform="rotate(65)">
              <stop stopColor="#f85398" />
              <stop offset=".5" stopColor="#966dfe" />
              <stop offset="1" stopColor="#58baff" />
            </linearGradient>
          </defs>
          <path fill="url(#gem)" d="M10 0Q11 9 20 10Q11 11 10 20Q9 11 0 10Q9 9 10 0" />
        </svg>
      ) : value === 'Groq' ? (
        <b className="groq">g</b>
      ) : (
        <PlugZap size={14} />
      )}
      {value}
    </span>
  )
}
export function Model({ obj, change, api, models }) {
  const [message, set] = useState('')
  return (
    <>
      <div className="pair">
        <Field label="Provider">
          <Select
            options={PROVIDERS}
            value={obj.provider}
            onChange={(v) => {
              change('provider', v)
              set('')
            }}
          />
        </Field>
        <Input
          {...{ obj, change }}
          label="Model ID"
          k="model"
          placeholder={models?.[obj.provider] || MODELS[obj.provider]}
        />
      </div>
      <div className="row wrap">
        <button
          className="small"
          disabled={message === 'Testing…'}
          onClick={async () => {
            if (
              !confirm(
                'Send one real test request? This counts against the daily budget and can incur charges.',
              )
            )
              return
            set('Testing…')
            try {
              const result = await api('/test', { provider: obj.provider, model: obj.model })
              set(result.model + ' · ' + result.tokens + ' tokens')
            } catch (e) {
              set(e.message)
            }
          }}
        >
          <PlugZap />
          Test connection
        </button>
        <small>{message || 'Blank uses the server default.'}</small>
      </div>
    </>
  )
}
export function CueEditor({ cfg, initial, onSubmit, close, schedule = false, turn = 1 }) {
  const [cue, set] = useState(initial)
  const entry = EVENTS.find((e) => e[0] === cue.type)
  const change = (k, v) => set({ ...cue, [k]: v })
  const seat = (k, l) => (
    <Field label={l}>
      <Select value={cue[k] || ''} onChange={(v) => change(k, v)}>
        {cfg.contestants.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </Field>
  )
  return (
    <Modal title={entry[1]} close={close}>
      {entry[3] && seat('target', cue.type === 'verdict' ? 'Winner' : 'Recipient')}
      {cue.type === 'alliance' && seat('other', 'Ally')}
      {cue.type !== 'eliminate' && (
        <Input
          obj={cue}
          change={change}
          multi={3}
          k="text"
          label={cue.type === 'character' ? 'Character name' : 'Message'}
          maxLength={cue.type === 'character' ? 26 : 2000}
        />
      )}
      {cue.type === 'vote' && (
        <label>
          <input
            type="checkbox"
            checked={cue.hidden ?? true}
            onChange={(e) => change('hidden', e.target.checked)}
          />{' '}
          Hidden ballots
        </label>
      )}
      {cue.type === 'countdown' && (
        <Input obj={{ seconds: 60, ...cue }} k="seconds" min={1} max={3600} change={change} label="Seconds" />
      )}
      <Input
        obj={cue}
        change={change}
        k="turn"
        min={turn}
        max={301}
        label={'Before turn' + (schedule ? '' : ' · blank to send now')}
        placeholder="Now"
      />
      <button
        className="primary"
        disabled={
          !cue.text.trim() || (schedule && !cue.turn) || (cue.type === 'alliance' && cue.target === cue.other)
        }
        onClick={() => {
          onSubmit({ ...cue, turn: cue.turn || undefined })
          close()
        }}
      >
        {cue.turn ? 'Save event' : 'Send now'}
      </button>
    </Modal>
  )
}
export function newCue(cfg, entry, turn) {
  return {
    type: entry[0],
    text: entry[2],
    turn,
    ...(entry[3] ? { target: cfg.contestants[0].id } : {}),
    ...(entry[0] === 'alliance' ? { other: cfg.contestants[1].id } : {}),
  }
}
export function Timeline({ cfg, events, act, turn = 1, studio = false }) {
  const [edit, set] = useState(null)
  const [type, choose] = useState('evidence')
  return (
    <div className="stack">
      <div className="row">
        <LockKeyhole size={15} />
        <small>Only the director sees upcoming events.</small>
      </div>
      <div className="row">
        <Select aria-label="Event type" value={type} onChange={choose}>
          {EVENTS.map((x) => (
            <option key={x[0]} value={x[0]}>
              {x[1]}
            </option>
          ))}
        </Select>
        <button
          onClick={() =>
            set({
              cue: newCue(
                cfg,
                EVENTS.find((x) => x[0] === type),
                turn,
              ),
            })
          }
        >
          <Plus />
          Add
        </button>
      </div>
      {events.map((e, i) => (
        <div key={i} className="cue">
          <div>
            <b>
              T{e.turn} · {label(e.type)}
            </b>
            <small> {nameOf(cfg, e.target)}</small>
            <p>{e.text}</p>
          </div>
          <div className="row tight">
            {[
              [Pencil, 'edit'],
              [ArrowUp, 'up'],
              [ArrowDown, 'down'],
              [Trash2, 'cancel'],
              ...(studio ? [] : [[Play, 'trigger']]),
            ].map(([Icon, kind]) => (
              <button
                key={kind}
                className="icon"
                title={kind}
                disabled={(kind === 'up' && !i) || (kind === 'down' && i === events.length - 1)}
                onClick={() => (kind === 'edit' ? set({ cue: e, index: i }) : act({ kind, index: i }))}
              >
                <Icon />
              </button>
            ))}
          </div>
        </div>
      ))}
      {edit && (
        <CueEditor
          {...{ turn, cfg }}
          initial={edit.cue}
          schedule
          close={() => set(null)}
          onSubmit={(cue) => act({ kind: 'cue', cue, index: edit.index })}
        />
      )}
    </div>
  )
}
