import { useState } from 'react'
import { Copy, Trash2, Pencil, Play, Globe, Download } from 'lucide-react'
import { download } from './ui'

export function Library({ library, open, change, api, setDraft }) {
  const [q, search] = useState('')
  return (
    <>
      <div className="pageHead">
        <h1>Experiment Library</h1>
        <a className="button" href="/audience" target="_blank" rel="noreferrer">
          <Globe />
          Audience view
        </a>
      </div>
      <div className="stack">
        <input
          placeholder="Search experiments"
          type="search"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        {!library.runs.length && <article>Launch an experiment from the Studio to save it here.</article>}
        {library.runs
          .filter((r) => r.title.toLowerCase().includes(q.toLowerCase()))
          .map((r) => (
            <article key={r.id} className="row wrap between saved">
              <div>
                <b>{r.title}</b>
                <p>
                  <small>
                    {r.mode === 'live' ? 'Live AI' : 'Scripted demo'} · {r.size} events ·{' '}
                    {['stop', 'verdict'].includes(r.last) ? 'Closed' : 'Saved'} ·{' '}
                    {new Date(r.updated).toLocaleString()}
                    {r.published ? ' · Published snapshot' : ''}
                  </small>
                </p>
              </div>
              <div className="row wrap">
                <button className="primary small" onClick={() => open(r.id)}>
                  <Play />
                  Open
                </button>
                <button className="small" onClick={() => setDraft(r.id)}>
                  Use setup
                </button>
                <button
                  title="Rename"
                  className="icon"
                  onClick={() => {
                    const title = prompt('Library title', r.title)
                    if (title) change(r.id, { kind: 'rename', title })
                  }}
                >
                  <Pencil />
                </button>
                <button
                  title="Duplicate"
                  className="icon"
                  onClick={() => change(r.id, { kind: 'duplicate' })}
                >
                  <Copy />
                </button>
                <button
                  className="small"
                  onClick={() => {
                    if (
                      confirm(
                        r.published
                          ? 'Remove this audience snapshot?'
                          : 'Publish the public transcript and cast to the local audience page? Review dialogue for spoken secrets first.',
                      )
                    )
                      change(r.id, { kind: 'publish', value: !r.published })
                  }}
                >
                  <Globe />
                  {r.published ? 'Unpublish' : 'Publish locally'}
                </button>
                <button
                  title="Delete"
                  className="icon danger"
                  onClick={() =>
                    confirm('Remove “' + r.title + '” and its published snapshot?') &&
                    change(r.id, { kind: 'delete', confirm: true })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            </article>
          ))}
        {!!library.legacy.length && <h2>Original saves · Private archives</h2>}
        {library.legacy.map((r) => (
          <button
            key={r.id}
            onClick={async () =>
              download(JSON.stringify(await api('/legacy', { id: r.id })), 'original-private.json')
            }
          >
            <Download />
            {r.id}
          </button>
        ))}
        {!!library.ideas.length && <h2>Audience ideas</h2>}
        {library.ideas.map((x, i) => (
          <article key={i}>{x.text}</article>
        ))}
      </div>
    </>
  )
}
