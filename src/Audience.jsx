import { useEffect, useState } from 'react'
import { history } from './timeline'
import Arena, { Stage, Transport, usePlayback } from './Arena'
function Watch({ data, all, select, api, refresh }) {
  const p = usePlayback(data, true)
  const [pick, choose] = useState(data.cfg.contestants[0].id)
  const [voted, set] = useState('')
  const branches = all.filter(
    (x) =>
      x.id !== data.id &&
      (x.parent === data.id || x.id === data.parent || (x.parent && x.parent === data.parent)),
  )
  const s = history(data.log)
  const [passed, mark] = useState([])
  const [fork, ask] = useState(null)
  const index = p.screen.frame?.i
  useEffect(() => {
    if (index === undefined || passed.includes(index) || !p.playing) return
    const options = branches.filter((x) => x.parent === data.id && x.branchAt === index)
    if (options.length) {
      p.play(false)
      ask(options)
      mark([...passed, index])
    }
  }, [index, p.playing, passed])
  useEffect(() => {
    if (data.parent && sessionStorage.getItem('choice') === data.id) {
      sessionStorage.removeItem('choice')
      p.review(Math.min(data.log.length - 1, data.branchAt + 1))
    }
  }, [])
  const [failure, warn] = useState('')
  return (
    <div className="stack">
      <div className="pageHead">
        <h1>{data.title}</h1>
        <button onClick={() => select('')}>Browse</button>
      </div>
      <Arena screen={p.screen} />
      <Transport playback={p} />
      {fork && (
        <div className="panel stack">
          <h2>What happens next?</h2>
          <button
            onClick={() => {
              ask(null)
              p.play(true)
            }}
          >
            Stay with this ending
          </button>
          {fork.map((x) => (
            <button
              key={x.id}
              onClick={() => {
                sessionStorage.setItem('choice', x.id)
                select(x.id)
              }}
            >
              {x.title}
            </button>
          ))}
        </div>
      )}
      <div className="panel stack">
        <h2>Pick your contestant</h2>
        <div className="row wrap">
          {data.cfg.contestants.map((c) => (
            <button key={c.id} className={pick === c.id ? 'selected' : ''} onClick={() => choose(c.id)}>
              {c.name} · {data.votes[c.id] || 0} votes
            </button>
          ))}
        </div>
        <small>
          {data.log.filter((e) => e.who === pick && e.type === 'line').length} speeches ·{' '}
          {s.scores[pick] || 0} points
        </small>
        <button
          onClick={async () => {
            try {
              const voter = localStorage.arenaVoter || crypto.randomUUID()
              localStorage.arenaVoter = voter
              await api('/public/vote', { id: data.id, voter, target: pick })
              set(pick)
              refresh()
            } catch (e) {
              warn(e.message)
            }
          }}
        >
          {voted === pick ? 'Vote recorded' : 'Vote for this contestant'}
        </button>
        {failure}
        {!!branches.length && (
          <>
            <h2>Choose another path</h2>
            {branches.map((x) => (
              <button key={x.id} onClick={() => select(x.id)}>
                {x.title}
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
export default function Audience({ api }) {
  const [data, load] = useState([]),
    [id, select] = useState(''),
    [idea, set] = useState(''),
    [note, notify] = useState('')
  const refresh = () =>
    api('/public')
      .then(load)
      .catch((e) => notify(e.message))
  useEffect(() => {
    refresh()
  }, [])
  const show = data.find((x) => x.id === id)
  return (
    <main className="audience">
      {show ? (
        <Watch key={show.id} data={show} {...{ select, api, refresh }} all={data} />
      ) : (
        <>
          <div className="pageHead">
            <h1>AI Arena · Replays</h1>
          </div>
          <div className="pair">
            {data.map((r) => (
              <article key={r.id}>
                <div className="poster">
                  <Stage cfg={r.cfg} preview />
                </div>
                <h2>{r.title}</h2>
                <button className="primary" onClick={() => select(r.id)}>
                  Watch replay
                </button>
              </article>
            ))}
          </div>
          {!data.length && <article>No published episodes yet.</article>}
          <div className="panel stack">
            <h2>Suggest an experiment</h2>
            <textarea value={idea} onChange={(e) => set(e.target.value)} maxLength={500} />
            <button
              disabled={!idea.trim()}
              onClick={async () => {
                try {
                  await api('/public/suggest', { text: idea })
                  set('')
                  notify('Suggestion received.')
                } catch (e) {
                  notify(e.message)
                }
              }}
            >
              Submit idea
            </button>
            {note}
          </div>
        </>
      )}
    </main>
  )
}
