import { useEffect, useRef, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trophy, Timer } from 'lucide-react'
import Robot from './Robot'
import Backdrop from './Backdrop'
import { history, nameOf, speaker, track } from './timeline'

export function Stage({ cfg, preview = false, state = {}, last, frozen = false }) {
  const n = cfg.contestants.length
  const pair = n === 2
  return (
    <div className={'stage ' + (preview ? 'preview' : '') + (pair ? ' duel' : '')} style={{ '--n': n }}>
      <Backdrop court={cfg.courtroom} />
      {pair && (preview || !last) && (
        <div className="versus">
          <svg viewBox="0 0 130 100">
            <path
              d="M6 41l26-11-9 9 95-33-9 15 18-3-23 21 16-5-8 13 16-3-19 11 3 10-96 29 17-14-32 4 21-25-20 6 19-21Z"
              fill="#181419"
            />
          </svg>
          <b>VS</b>
        </div>
      )}
      <div className="players">
        {cfg.contestants.map((c, i) => {
          const won = state.winner === c.id
          const speaking = last?.who === c.id && ['line', 'rebuttal'].includes(last.type)
          const out = state.out?.includes(c.id)
          const manual = state.moods?.[c.id]
          const mood =
            manual && manual !== 'auto'
              ? manual
              : won
                ? 'victorious'
                : out || state.winner
                  ? 'defeated'
                  : speaking && !frozen
                    ? 'talking'
                    : last?.type === 'evidence'
                      ? 'shocked'
                      : last?.type === 'twist'
                        ? 'confused'
                        : last?.type === 'dilemma'
                          ? 'thinking'
                          : last?.who
                            ? 'suspicious'
                            : 'idle'
          return (
            <div
              key={c.id}
              style={{ '--accent': c.color }}
              className={'player ' + (speaking ? 'speaking ' : '') + (out ? 'eliminated' : '')}
            >
              <div className="actor">
                <Robot seat={i} mood={mood} color={c.color} />
              </div>
              <div className="lectern" />
              <div className="plate" style={{ '--letters': Math.max(11, c.name.length) }}>
                <b>{c.name || 'Contestant'}</b>
                {!preview && <em>{state.scores?.[c.id] ?? 0}</em>}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function usePlayback(show, initiallyReplay = false) {
  const [replay, setReplay] = useState(initiallyReplay)
  const [speed, setSpeed] = useState(1),
    [position, seek] = useState(0),
    [playing, play] = useState(false)
  const [bounds, setBounds] = useState(null)
  const frames = useMemo(() => track(show), [show])
  const last = frames.at(-1)
  const start = frames.find((f) => f.i === (bounds?.[0] ?? 0))?.start || 0
  const end = frames.findLast((f) => f.i === (bounds?.[1] ?? last?.i))?.end || 0
  const liveStart = frames.find((f) => f.i === last?.i)?.start || 0
  const prev = useRef(0)
  const size = show.log.length
  useEffect(() => {
    if (!replay && size !== prev.current) {
      const f = frames.find((f) => f.i === (prev.current && size > prev.current ? prev.current : last?.i))
      seek(f?.start || 0)
      play(!!f)
      setBounds(null)
    }
    prev.current = size
  }, [size, replay])
  useEffect(() => {
    if (!playing) return
    let then = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      const delta = (now - then) * speed
      seek((p) => Math.min(end, p + delta))
      then = now
    }, 80)
    return () => clearInterval(timer)
  }, [end, speed, playing])
  useEffect(() => {
    if (position >= end && playing) play(false)
  }, [position, end, playing])
  function review(from = 0, to = size - 1, autoplay = true) {
    setReplay(true)
    setBounds([from, to])
    seek(frames.find((f) => f.i === from)?.start || 0)
    play(autoplay)
  }
  function back() {
    setReplay(false)
    setBounds(null)
    seek(liveStart)
    play(true)
  }
  function toggle() {
    if (position >= end) seek(replay ? start : liveStart)
    play(!playing)
  }
  const frame =
    frames.find((f) => f.end > position && f.start < end && f.start >= start) ||
    frames.findLast((f) => f.end <= end)
  const index = frame?.i
  const state = useMemo(() => history(show.log.slice(0, index === undefined ? 0 : index + 1)), [index, show])
  const timerStart = state.timer ? frames.find((f) => f.i === show.log.indexOf(state.timer))?.start : 0
  const [clock, setClock] = useState(Date.now())
  const timer = useRef({ key: '', at: 0 })
  const timerKey = state.timer ? String(timerStart) : ''
  useEffect(() => {
    if (!state.timer || replay) return
    if (timer.current.key !== timerKey) timer.current = { key: timerKey, at: Date.now() }
    setClock(Date.now())
    const id = setInterval(() => setClock(Date.now()), 250)
    return () => clearInterval(id)
  }, [timerKey, replay])
  const seconds = state.timer
    ? Math.max(
        0,
        state.timer.seconds -
          Math.floor(Math.max(0, replay ? position - timerStart : clock - timer.current.at) / 1000),
      )
    : null
  const silent = show.log[index]?.type === 'mood'
  const display = silent ? frames.findLast((f) => f.i < index && show.log[f.i].type !== 'mood') : frame
  const screen = {
    cfg: show.cfg,
    mode: show.mode,
    frame: display,
    last: show.log[display?.i],
    state,
    seconds,
    frozen: !playing,
  }
  return { screen, position, seek, toggle, playing, play, speed, setSpeed, start, end, review, back, replay }
}
export const formatTime = (ms) =>
  Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0')
export function Transport({ playback: p }) {
  return (
    <div className="row scrub">
      <button className="small" onClick={p.toggle}>
        {p.playing ? 'Pause' : 'Play'}
      </button>
      <small>{formatTime(p.position - p.start)}</small>
      <input
        aria-label="Timeline"
        type="range"
        min={p.start}
        max={p.end}
        value={p.position}
        onChange={(e) => p.seek(+e.target.value)}
      />
      <small>{formatTime(p.end - p.start)}</small>
      <select aria-label="Playback speed" value={p.speed} onChange={(e) => p.setSpeed(+e.target.value)}>
        {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((n) => (
          <option value={n} key={n}>
            {n}×
          </option>
        ))}
      </select>
    </div>
  )
}

export default function Arena({ screen, tall = false }) {
  const { cfg, last, state, seconds, frame, mode, frozen } = screen
  const isEvent = last && !['line', 'host', 'mood', 'score', 'ballot', 'ruling'].includes(last.type)
  const evidence = last?.type === 'evidence'
  const person = cfg.contestants.find((c) => c.id === last?.who)
  const [round, announce] = useState(false)
  useEffect(() => {
    if (!last || last.type !== 'line') return
    announce(true)
    const t = setTimeout(() => announce(false), 1300)
    return () => {
      clearTimeout(t)
      announce(false)
    }
  }, [state.round, last?.type === 'line' && state.spoken.length === 1])
  return (
    <div className={'composition ' + (tall ? 'tall' : '')}>
      <Stage {...{ cfg, state, last, frozen }} />
      <div className="broadcastTop">
        <strong>
          <i>AI</i> ARENA
        </strong>
        <span>
          {mode === 'demo' ? 'Demo · ' : ''}Round {state.round}
        </span>
        {seconds !== null && (
          <span>
            <Timer />
            {formatTime(seconds * 1000)}
          </span>
        )}
      </div>
      <AnimatePresence>
        {round && (
          <motion.div
            key={state.round}
            className="roundTitle"
            initial={{ scale: 1.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            Round {state.round}
          </motion.div>
        )}
      </AnimatePresence>
      {state.winner && (
        <motion.div
          key={state.winner}
          initial={{ y: '-50%', scale: 2, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="winner"
        >
          <Trophy />
          {nameOf(cfg, state.winner)} wins
        </motion.div>
      )}
      <motion.div
        key={frame?.i + '-' + frame?.page}
        initial={{ y: evidence ? 50 : 8, opacity: 0.3 }}
        animate={{ y: 0, opacity: 1 }}
        className={'captions ' + (evidence ? 'exhibit' : '')}
      >
        <strong style={{ color: person?.color }}>
          {evidence ? 'Exhibit' : last ? speaker(cfg, last) : 'Up next'}
        </strong>
        <p>{last ? frame.text : cfg.title}</p>
      </motion.div>
      {isEvent && !state.winner && (
        <motion.div
          className="eventFlash"
          key={frame.i}
          initial={{ x: '-100%' }}
          animate={{ x: '110%' }}
          transition={{ duration: 0.52 }}
        />
      )}
    </div>
  )
}

export function useBroadcast(payload) {
  const [key] = useState(() => crypto.randomUUID())
  const ref = useRef(null),
    last = useRef(payload)
  useEffect(() => {
    const channel = new BroadcastChannel(key)
    ref.current = channel
    channel.onmessage = (e) => {
      if (e.data === 'ready') channel.postMessage(last.current)
    }
    return () => channel.close()
  }, [key])
  const serialized = JSON.stringify(payload)
  useEffect(() => {
    last.current = payload
    ref.current?.postMessage(payload)
  }, [serialized])
  return () => window.open('/screen#' + key, '_blank', 'noopener,noreferrer')
}

export function Screen() {
  const [data, set] = useState(),
    [layout, change] = useState(false)
  useEffect(() => {
    const channel = new BroadcastChannel(location.hash.slice(1))
    channel.onmessage = (e) => {
      set(e.data)
    }
    channel.postMessage('ready')
    function keys(e) {
      if (e.key.toLowerCase() === 'f')
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      if (e.key.toLowerCase() === 'p') change((v) => !v)
    }
    window.addEventListener('keydown', keys)
    return () => {
      channel.close()
      window.removeEventListener('keydown', keys)
    }
  }, [])
  return (
    <div className="screen" onDoubleClick={() => document.documentElement.requestFullscreen()}>
      {data && <Arena screen={data.screen} tall={layout ? !data.tall : data.tall} />}
    </div>
  )
}
