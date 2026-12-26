import { Bookmark, Check, Pencil, Play, RefreshCw, RotateCcw, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { agentById } from '../lib/agents'
import { engine } from '../lib/engine'
import { modelById } from '../lib/models'
import type { Creation } from '../lib/types'
import { useApp, useCreation, type Job } from '../store'
import { Art } from './Art'
import { Player } from './Player'

type Checking = Extract<Job, { stage: 'check' }>

function CheckPrompt({ job }: { job: Checking }) {
  const { refine, make, cancel } = useApp()
  const { req, refined, attempt } = job
  const [text, setText] = useState(() => refined.parts.map(p => p.text).join(''))
  const [lyrics, setLyrics] = useState(refined.lyrics)
  const [editing, setEditing] = useState(false)
  const agent = agentById(req.agentId), original = refined.parts.map(p => p.text).join('')
  return (
    <section className="card stage check" aria-label="Check your prompt">
      <header><h2>Check your prompt</h2><button className="icon" aria-label="Close" onClick={cancel}><X size={18} /></button></header>
      <div className={refined.lyrics != null ? 'cols three' : 'cols'}>
        <div><h3>You wrote</h3><p className="yours">{req.prompt}</p></div>
        <div><h3>Refined with the {agent.name} agent</h3>
          {editing ? <textarea id="refined" aria-label="Refined prompt" value={text} autoFocus onChange={e => setText(e.target.value)} />
            : <p className="new">{text === original ? refined.parts.map((p, i) => (p.added ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>)) : text}</p>}
        </div>
        {refined.lyrics != null && <div><h3>Lyrics</h3>{editing ? <textarea id="lyrics" aria-label="Lyrics" value={lyrics} onChange={e => setLyrics(e.target.value)} /> : <p className="lyrics">{lyrics}</p>}</div>}
      </div>
      <footer>
        <button className="pill" onClick={() => refine(req, attempt + 1)}><RefreshCw size={15} />Try again</button>
        <button className="pill" onClick={() => setEditing(!editing)}>{editing ? <Check size={15} /> : <Pencil size={15} />}{editing ? 'Done editing' : 'Edit'}</button>
        <button className="primary" disabled={!text.trim()} onClick={() => make(req, text.trim(), lyrics)}><Play size={16} fill="currentColor" />Looks good, generate</button>
      </footer>
    </section>
  )
}

const ratio = (c: Creation) => { const [w, h] = c.settings.resolution.split(' × ').map(Number); return w / h }

function Result({ creation }: { creation: Creation }) {
  const app = useApp()
  const c = useCreation(creation.id) ?? creation, r = ratio(c)
  return (
    <section className="card stage result" aria-label="Result">
      {c.kind === 'image' && <div className="pic" style={{ aspectRatio: r }}><Art c={c} w={Math.round(900 * Math.min(1, r))} h={Math.round(900 / Math.max(1, r))} /></div>}
      <div className="about">
        <header><h2>{c.prompt}</h2><button className="icon" aria-label="Close" onClick={app.cancel}><X size={18} /></button></header>
        {c.kind === 'music' && <Player c={c} />}
        <div className="text">
          {c.lyrics && <p className="lyrics">{c.lyrics}</p>}
          <p>{c.refined}</p>
        </div>
        <p className="meta">{agentById(c.agentId).name} agent, {modelById(c.modelId).name}, {c.kind === 'image' ? c.settings.resolution : { both: 'voice and music', music: 'music only', voice: 'voice only' }[c.settings.sound]}{engine.demo && <i>Sample result</i>}</p>
        <footer>
          <button className="pill" aria-pressed={c.saved} onClick={() => app.toggleSaved(c.id)}><Bookmark size={15} fill={c.saved ? 'currentColor' : 'none'} />{c.saved ? 'In library' : 'Save to library'}</button>
          <button className="pill" onClick={() => app.reuse(c)}><Pencil size={15} />Change</button>
          <button className="primary" onClick={() => app.again(c)}><RotateCcw size={16} />Generate again</button>
        </footer>
      </div>
    </section>
  )
}

export function Stage({ job }: { job: Job }) {
  const { cancel, submit } = useApp()
  if (job.stage === 'check') return <CheckPrompt key={job.attempt} job={job} />
  if (job.stage === 'done') return <Result creation={job.creation} />
  if (job.stage === 'failed') return (
    <section className="card stage busy" role="alert"><h2>That did not work</h2><p>{job.message}</p>
      <footer><button className="pill" onClick={cancel}>Close</button><button className="primary" onClick={submit}>Try again</button></footer></section>
  )
  const making = job.stage === 'making', done = making ? job.done : 0
  return (
    <section className="card stage busy" aria-live="polite">
      <Sparkles className="spark pulse" size={38} fill="currentColor" strokeWidth={1} />
      <h2>{making ? (job.req.kind === 'image' ? 'Creating your image' : 'Creating your music') : `The ${agentById(job.req.agentId).name} agent is refining your prompt`}</h2>
      <div className={making ? 'progress' : 'progress loop'} role="progressbar" aria-valuenow={making ? Math.round(done * 100) : undefined}><i style={making ? { width: `${done * 100}%` } : undefined} /></div>
      <p>{making ? job.label : 'You can check it before anything is created.'}</p>
      <button className="pill" onClick={cancel}>Cancel</button>
    </section>
  )
}
