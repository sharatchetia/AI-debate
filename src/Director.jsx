import { useState, useMemo, useRef, useEffect } from 'react'
import {
  Play,
  Pause,
  SkipForward,
  Square,
  MonitorPlay,
  Send,
  Smartphone,
  Monitor,
  LockKeyhole,
  Mic2,
  Scissors,
  Clapperboard,
  VolumeX,
  Volume2,
  ArrowLeft,
} from 'lucide-react'
import { EVENTS, MOODS } from './data'
import { Select, CueEditor, newCue, Timeline, download } from './ui'
import { history, program, transcript, nameOf, speaker, active, track, label } from './timeline'
import Arena, { Transport, usePlayback, useBroadcast, formatTime } from './Arena'

function Transcript({ run, show, review, manage, speed }) {
  const [q, search] = useState(''),
    [filter, setFilter] = useState('All')
  const [from, start] = useState(0),
    [to, end] = useState(null)
  const last = show.log.length - 1,
    finish = to ?? last
  const frames = track(show, from, finish, speed)
  const tags = ['Bookmark', 'Highlight', 'Funny', 'Dramatic']
  let j = -1
  return (
    <div className="stack">
      <div className="row">
        <input
          type="search"
          placeholder="Search transcript and events"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <Select value={filter} onChange={setFilter} options={['All', ...tags]} />
      </div>
      {last >= 0 && (
        <div className="clip stack">
          <div className="row wrap">
            <b>Public scenes</b>
            <input
              aria-label="From scene"
              type="number"
              min="1"
              max={last + 1}
              value={from + 1}
              onChange={(e) => start(Math.max(0, Math.min(+e.target.value - 1, finish)))}
            />{' '}
            to
            <input
              aria-label="Through scene"
              type="number"
              min={from + 1}
              max={last + 1}
              value={finish + 1}
              onChange={(e) => end(Math.min(last, Math.max(+e.target.value - 1, from)))}
            />
            <small>≈ {formatTime(frames.at(-1)?.end || 0)}</small>
            <button className="small" onClick={() => review(from, finish)}>
              Replay
            </button>
          </div>
          <div className="row wrap">
            <button
              className="small"
              onClick={() => {
                const title = prompt('Short title', 'Short ' + (run.clips.length + 1))
                if (title) manage({ kind: 'clip', from, to: finish, title })
              }}
            >
              <Scissors />
              Save Short
            </button>
            {['txt', 'json', 'srt'].map((k) => (
              <button
                className="small"
                key={k}
                onClick={() =>
                  download(
                    transcript(show, k, from, finish, speed),
                    'arena-' + (from + 1) + '-' + (finish + 1) + '.' + k,
                  )
                }
              >
                {k.toUpperCase()}
              </button>
            ))}
          </div>
          {run.clips.map((c, i) => (
            <div className="row wrap" key={i}>
              <b>{c.title}</b>
              <small>
                {c.from + 1}–{c.to + 1}
              </small>
              <button
                className="small"
                onClick={() => {
                  start(c.from)
                  end(c.to)
                }}
              >
                Select
              </button>
              <button className="small" onClick={() => review(c.from, c.to)}>
                Play
              </button>
              <button className="small" onClick={() => manage({ kind: 'unclip', index: i })}>
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
      <div className="scrollLog">
        {run.log.map((e, i) => {
          if (!e.private) j++
          const index = j,
            by = speaker(run.cfg, e),
            assigned = run.tags[i] || []
          if (
            !(by + ' ' + e.text).toLowerCase().includes(q.toLowerCase()) ||
            (filter !== 'All' && !assigned.includes(filter))
          )
            return null
          return (
            <article key={i}>
              <small>
                {e.private
                  ? 'Private · ' + e.recipients.map((id) => nameOf(run.cfg, id)).join(' + ')
                  : '#' + (j + 1)}{' '}
                · R{e.round} · {new Date(e.at).toLocaleTimeString()}
              </small>
              <h4>{by}</h4>
              <p>{e.text}</p>
              <div className="row wrap tight">
                {!e.private && (
                  <>
                    <button className="small" onClick={() => review(index, index)}>
                      Play
                    </button>
                    <button
                      className="small"
                      onClick={() => {
                        if (confirm('Continue in a new branch after this scene?'))
                          manage({ kind: 'branch', index })
                      }}
                    >
                      Branch
                    </button>
                  </>
                )}
                {tags.map((tag) => (
                  <button
                    key={tag}
                    className={'small ' + (assigned.includes(tag) ? 'selected' : '')}
                    onClick={() => manage({ kind: 'tag', index: i, tag })}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

function Cast({ run, act, state }) {
  return (
    <div className="stack">
      {run.cfg.contestants.map((c) => (
        <article key={c.id} className="stack">
          <div className="row between">
            <strong style={{ color: c.color }}>{c.name}</strong>
            <span>{state.scores[c.id] || 0} pts</span>
            <div className="row tight">
              {[-1, 1].map((delta) => (
                <button
                  key={delta}
                  className="small"
                  onClick={() => act({ kind: 'score', target: c.id, delta })}
                >
                  {delta === 1 ? '+1' : '−1'}
                </button>
              ))}
            </div>
          </div>
          <Select
            aria-label={'Expression for ' + c.name}
            value={state.moods[c.id] || 'auto'}
            options={['auto', ...MOODS]}
            onChange={(mood) => act({ kind: 'mood', target: c.id, mood })}
          />
          <small>
            {c.provider} · {c.model || 'Demo'}
          </small>
          <p>
            <LockKeyhole size={13} /> {c.objective} {c.secret}
          </p>
          {run.log
            .filter((e) => e.recipients?.includes(c.id))
            .map((e, i) => (
              <small key={i}>
                {label(e.type)} · {e.text}
              </small>
            ))}
        </article>
      ))}
    </div>
  )
}

export default function Director({ run, send, manage, busy, refresh }) {
  const { cfg, usage: u, pending } = run
  const [tab, setTab] = useState('Controls'),
    [cue, edit] = useState(null),
    [as, setAs] = useState(cfg.host),
    [line, setLine] = useState('')
  const [tall, layout] = useState(false),
    [auto, setAuto] = useState(false),
    [delay, setDelay] = useState(2),
    [sound, mute] = useState(false)
  const audio = useRef(null)
  const state = useMemo(() => history(run.log), [run])
  const show = useMemo(() => program(run), [run])
  const p = usePlayback(show, run.replay)
  const open = useBroadcast({ screen: p.screen, tall })
  const canJudge = run.mode === 'live' && cfg.judge === 'AI judge'
  const isDone = state.closed || run.replay
  const labels = {
    host: 'Host response needed',
    objection: 'Hear objection',
    ballot: 'Collect vote',
    reveal: 'Reveal results',
    judge: canJudge ? 'AI judgement' : 'Choose winner',
    event: 'Next event',
    line: 'Next turn',
    limit: canJudge ? 'AI judgement' : 'Choose winner',
    closed: 'Closed',
  }
  const needJudge = ['judge', 'limit'].includes(pending)
  const act = async (cmd) => {
    setAuto(false)
    return send(cmd)
  }
  const intervene = (entry) => {
    setAuto(false)
    edit(newCue({ ...cfg, contestants: active(cfg, state) }, entry))
  }
  function next() {
    if (isDone || busy || pending === 'host') return
    if (needJudge && !canJudge) return intervene(EVENTS.at(-1))
    return send({ kind: pending === 'reveal' ? 'reveal' : needJudge ? 'judge' : 'step' }).then((ok) => {
      if (!ok) setAuto(false)
    })
  }
  const pause = () => {
    setAuto(false)
    p.play(false)
    if (busy) send({ kind: 'pause' })
  }
  const review = async (from = 0, to = show.log.length - 1) => {
    setAuto(false)
    if (run.replay || (await send({ kind: 'replay' }))) p.review(from, to)
  }
  useEffect(() => {
    if (!auto || busy) return
    if (isDone || pending === 'host' || pending === 'reveal' || needJudge) {
      setAuto(false)
      return
    }
    if (p.playing) return
    const timer = setTimeout(next, delay * 1000)
    return () => clearTimeout(timer)
  }, [auto, busy, run, p.playing, delay])
  useEffect(() => {
    function key(e) {
      if (e.target.closest('textarea,input,select,button,dialog') || document.querySelector('dialog[open]'))
        return
      if (e.code === 'Space') {
        e.preventDefault()
        run.replay ? p.toggle() : auto || busy ? pause() : next()
      }
      if (e.key.toLowerCase() === 'i' && !isDone) act({ kind: 'interrupt' })
      if (e.key.toLowerCase() === 'p') layout(!tall)
      if (e.key === 'Escape') pause()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  useEffect(() => {
    if (!audio.current || !sound) return
    const a = audio.current,
      o = a.createOscillator(),
      g = a.createGain()
    o.frequency.value = p.screen.last?.type === 'line' ? 440 : 220
    g.gain.setValueAtTime(0.06, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.23)
    o.connect(g).connect(a.destination)
    o.start()
    o.stop(a.currentTime + 0.24)
  }, [p.screen.frame?.i])
  const reply = async () => {
    if (line.trim() && (await act({ kind: 'host', text: line, as }))) setLine('')
  }
  return (
    <>
      <div className="pageHead">
        <div>
          <h1>Director Control Room</h1>
          <p className="muted">
            {run.title} · {run.mode === 'demo' ? 'Scripted demo' : 'Live AI'}
          </p>
        </div>
        <div className="row">
          <button
            className="icon"
            title="Toggle sound"
            onClick={() => {
              audio.current ??= new AudioContext()
              audio.current.resume()
              mute(!sound)
            }}
          >
            {sound ? <Volume2 /> : <VolumeX />}
          </button>
          <button title="Switch layout" onClick={() => layout(!tall)}>
            {tall ? <Smartphone /> : <Monitor />}
            {tall ? '9:16' : '16:9'}
          </button>
          <button className="primary" onClick={open}>
            <MonitorPlay />
            Open Arena
          </button>
        </div>
      </div>
      <div className="studioGrid director">
        <section className="stack">
          <div className={'monitor ' + (tall ? 'vertical' : '')}>
            <Arena screen={p.screen} tall={tall} />
          </div>
          <div className="panel stack controls">
            {run.replay ? (
              <>
                <div className="row between">
                  <b className="gold">Replay · No generation</b>
                  <button
                    className="small"
                    onClick={async () => {
                      if (await act({ kind: 'return' })) p.back()
                    }}
                  >
                    <ArrowLeft />
                    Exit replay
                  </button>
                </div>
                <Transport playback={p} />
              </>
            ) : (
              <>
                <div className="row wrap between">
                  <div className="row wrap">
                    {!state.closed && (
                      <>
                        <button className="primary" disabled={busy || pending === 'host'} onClick={next}>
                          <SkipForward />
                          {busy ? 'Working…' : labels[pending]}
                        </button>
                        <button
                          disabled={!busy && !auto && (needJudge || ['host', 'reveal'].includes(pending))}
                          onClick={() =>
                            auto || busy ? pause() : (p.position < p.end && p.play(true), setAuto(true))
                          }
                        >
                          {auto || busy ? (
                            <>
                              <Pause />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play />
                              Auto
                            </>
                          )}
                        </button>
                        <button
                          className="icon danger"
                          title="Stop experiment"
                          onClick={() =>
                            confirm('Close this run permanently? You can still replay and branch it.') &&
                            act({ kind: 'stop' })
                          }
                        >
                          <Square />
                        </button>
                      </>
                    )}
                    {!!show.log.length && <button onClick={() => review()}>Replay</button>}
                  </div>
                  <small>
                    Turn {state.turn}/{cfg.maxTurns} · Round {state.round}/{cfg.maxRounds}
                  </small>
                </div>
                {!state.closed && (
                  <div className="row wrap">
                    <small>Gap {delay}s</small>
                    <input
                      aria-label="Gap"
                      className="gapRange"
                      type="range"
                      min="1"
                      max="15"
                      value={delay}
                      onChange={(e) => setDelay(+e.target.value)}
                    />
                    <small>Subtitles</small>
                    <select
                      aria-label="Subtitle pace"
                      value={p.speed}
                      onChange={(e) => p.setSpeed(+e.target.value)}
                    >
                      {[0.5, 0.75, 1, 1.25, 1.5, 2, 3].map((x) => (
                        <option value={x} key={x}>
                          {x}×
                        </option>
                      ))}
                    </select>
                    <button className="small" onClick={p.toggle}>
                      {p.playing ? 'Hold captions' : 'Play captions'}
                    </button>
                  </div>
                )}
              </>
            )}
            <small>
              {u.requests}/{u.limit} requests · {u.day}/{u.daily} daily · {u.tokens} tokens · $
              {u.usd.toFixed(4)} estimated{u.unknown ? ' + ' + u.unknown + ' unpriced' : ''}
            </small>
          </div>
          {!isDone && (
            <div className={'panel host ' + (state.question ? 'required' : '')}>
              <div className="row between">
                <h2>
                  <Mic2 />
                  Host dialogue
                </h2>
                <Select value={as} onChange={setAs} options={[cfg.host, ...state.characters]} />
              </div>
              <div className="row">
                <input
                  maxLength={4000}
                  value={line}
                  onChange={(e) => setLine(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') reply()
                  }}
                  placeholder={state.question ? 'Answer the question to continue…' : 'Speak as ' + as + '…'}
                />
                <button className="primary" disabled={!line.trim()} onClick={reply}>
                  <Send />
                  Send
                </button>
              </div>
            </div>
          )}
        </section>
        <section className="settings panel">
          <div className="tabs">
            {['Controls', 'Timeline', 'Cast', 'Transcript'].map((x) => (
              <button
                key={x}
                className={tab === x ? 'active' : ''}
                onClick={() => {
                  setAuto(false)
                  setTab(x)
                }}
              >
                {x}
              </button>
            ))}
          </div>
          {tab === 'Controls' && (
            <div className="stack">
              {isDone ? (
                <>
                  <h2>{run.replay ? 'Reviewing footage' : 'Experiment closed'}</h2>
                  <button onClick={() => setTab('Transcript')}>Scenes, Shorts and exports</button>
                </>
              ) : (
                <>
                  <h2>
                    <Clapperboard />
                    Interventions
                  </h2>
                  <div className="pair actionGrid">
                    <button onClick={() => act({ kind: 'interrupt' })}>
                      {state.objection ? 'Sustain objection' : 'Interrupt'}
                    </button>
                    <button disabled={pending !== 'line' || busy} onClick={() => act({ kind: 'skip' })}>
                      Pass turn
                    </button>
                    {EVENTS.map((x) => (
                      <button
                        key={x[0]}
                        onClick={() => (x[0] === 'judge' && canJudge ? act({ kind: 'judge' }) : intervene(x))}
                      >
                        {['secret', 'alliance', 'deal', 'betrayal'].includes(x[0]) && <LockKeyhole />}
                        {x[0] === 'judge' && canJudge ? 'AI judgement' : x[1]}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <b>Recent events</b>
              {!run.log.length && <small>Start with Next turn, or enter your opening line.</small>}
              {run.log
                .slice(-5)
                .reverse()
                .map((e, i) => (
                  <article key={i}>
                    <small>
                      {speaker(cfg, e)}
                      {e.private ? ' · Private' : ''}
                    </small>
                    <p>{e.text}</p>
                    {e.limited && <small>Word limit applied</small>}
                  </article>
                ))}
            </div>
          )}
          {tab === 'Timeline' && (
            <fieldset disabled={isDone}>
              <Timeline {...{ cfg, act }} events={run.queue} turn={state.turn + 1} />
            </fieldset>
          )}
          {tab === 'Cast' && (
            <fieldset disabled={isDone}>
              <Cast {...{ run, act, state }} />
            </fieldset>
          )}
          {tab === 'Transcript' && <Transcript {...{ run, show, review, manage }} speed={p.speed} />}
        </section>
      </div>
      {cue && (
        <CueEditor
          cfg={{ ...cfg, contestants: active(cfg, state) }}
          initial={cue}
          close={() => edit(null)}
          turn={state.turn + 1}
          onSubmit={(cue) => act({ kind: 'cue', cue })}
        />
      )}
    </>
  )
}
