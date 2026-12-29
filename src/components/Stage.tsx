import { Bookmark, Download, Check, Pencil, Play, RefreshCw, RotateCcw, TriangleAlert, X, Wrench } from 'lucide-react'
import { useState, type CSSProperties, type ReactNode } from 'react'
import { modelName } from '../lib/models'
import type { Attachment, Creation, Kind, Refined, Settings } from '../lib/types'
import { useApp, useCreation, type Job } from '../store'
import { Art, useTrueSize } from './Art'
import { Player } from './Player'

const ratio = (s: Settings) => { const [w, h] = s.resolution.split(' × ').map(Number); return w / h }
const plain = (r: Refined) => r.parts.map(p => p.text).join('')

/** The one layout every step shares: the picture or the sound on the left, the words that make it on the right. */
function Frame({ name, label, view, caption, words, foot, onClose, role, live }: {
  name: string; label: string; view: ReactNode; caption?: ReactNode; words: ReactNode; foot: ReactNode; onClose: () => void; role?: string; live?: CSSProperties
}) {
  return (
    <section className={`card stage work ${name}`} aria-label={label} role={role} style={live}>
      <div className="view"><div className="canvas">{view}</div>{caption && <div className="caption" role="status">{caption}</div>}</div>
      <div className="about">
        <button className="icon" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <div className="words">{words}</div>
        <footer>{foot}</footer>
      </div>
    </section>
  )
}

function Yours({ prompt, files = [] }: { prompt: string; files?: Attachment[] }) {
  // A long prompt folds, so the refined one stays in view below it.
  const [all, setAll] = useState(false), long = prompt.length > 170 || prompt.split('\n').length > 3
  return (
    <div className="said"><h3>Your prompt</h3><p className={long && !all ? 'yours short' : 'yours'}>{prompt}</p>
      {long && <button className="link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Show less' : 'Show all'}</button>}
      {files.length > 0 && <div className="sent">{files.map(f => f.url ? <img key={f.id} src={f.url} alt={f.name} title={f.name} /> : <span key={f.id}>{f.name}</span>)}</div>}</div>
  )
}
function Told({ text, lyrics }: { text?: string; lyrics?: string }) {
  return <>
    {text && <div className="told"><h3>Refined prompt</h3><p className="new">{text}</p></div>}
    {lyrics && <div className="sung"><h3>Lyrics</h3><p className="lyrics">{lyrics}</p></div>}
  </>
}

/** A picture coming into focus, or a sound taking shape. It rests until the making starts. */
function Dream({ kind, settings, awake }: { kind: Kind; settings: Settings; awake: boolean }) {
  if (kind === 'music') return (
    <div className={awake ? 'bars' : 'bars rest'} aria-hidden="true">{Array.from({ length: 30 }, (_, i) => <i key={i} style={{ animationDuration: `${0.8 + ((i * 7) % 9) / 10}s`, animationDelay: `-${((i * 13) % 17) / 10}s`, height: `${34 + 66 * Math.abs(Math.sin(i * 0.55))}%` }} />)}</div>
  )
  return <div className={awake ? 'dream sized' : 'dream sized rest'} style={{ '--r': ratio(settings) } as CSSProperties} aria-hidden="true"><i /><i /><i /><i /><span /></div>
}

function CheckPrompt({ job }: { job: Extract<Job, { stage: 'check' }> }) {
  const { refine, make, cancel } = useApp()
  const { req, refined, attempt } = job, original = plain(refined)
  const [text, setText] = useState(original)
  const [lyrics, setLyrics] = useState(refined.lyrics)
  const [editing, setEditing] = useState(false)
  return (
    <Frame name={`check ${req.kind}`} label="Check your prompt" onClose={cancel}
      view={<Dream kind={req.kind} settings={req.settings} awake={false} />}
      caption={<><h2>Check your prompt</h2><p>{req.kind === 'image' ? 'Your image' : 'Your music'} starts when you say so</p></>}
      words={<>
        <Yours prompt={req.prompt} files={req.attachments} />
        <div className="told"><h3>Refined prompt</h3>
          {editing ? <textarea id="refined" aria-label="Refined prompt" value={text} autoFocus onChange={e => setText(e.target.value)} />
            : <p className="new fresh">{text === original ? refined.parts.map((p, i) => (p.added ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>)) : text}</p>}
        </div>
        {refined.lyrics != null && <div className="sung"><h3>Lyrics</h3>{editing ? <textarea id="lyrics" aria-label="Lyrics" value={lyrics} onChange={e => setLyrics(e.target.value)} /> : <p className="lyrics">{lyrics}</p>}</div>}
      </>}
      foot={<>
        <button className="pill" onClick={() => refine(req, attempt + 1)}><RefreshCw size={15} />Try again</button>
        <button className="pill" onClick={() => setEditing(!editing)}>{editing ? <Check size={15} /> : <Pencil size={15} />}{editing ? 'Done editing' : 'Edit'}</button>
        <button className="primary" disabled={!text.trim()} onClick={() => make(req, text.trim(), lyrics)}><Play size={16} fill="currentColor" />Looks good, generate</button>
      </>} />
  )
}

function Result({ creation }: { creation: Creation }) {
  const app = useApp()
  const c = useCreation(creation.id) ?? creation, { w, h, onLoadCapture } = useTrueSize(c), r = w / h
  return (
    <Frame name={`result ${c.kind}`} label="Result" onClose={app.cancel}
      view={c.kind === 'image' ? <div className="pic sized" onLoadCapture={onLoadCapture} style={{ '--r': r } as CSSProperties}><Art c={c} w={Math.round(900 * Math.min(1, r))} h={Math.round(900 / Math.max(1, r))} /></div>
        : <Dream kind="music" settings={c.settings} awake={false} />}
      caption={c.kind === 'music' && <Player c={c} />}
      words={<><Yours prompt={c.prompt} /><Told text={c.refined === c.prompt ? undefined : c.refined} lyrics={c.lyrics} />
        <p className="meta">{modelName(c.modelId)}, {c.kind === 'image' ? `${w} × ${h}` : { both: 'voice and music', music: 'music only', voice: 'voice only' }[c.settings.sound]}{!c.mediaUrl && <i>Sample result</i>}</p></>}
      foot={<>
        <button className="icon" title={c.saved ? 'Remove from library' : 'Keep in library'} aria-label={c.saved ? 'Remove from library' : 'Keep in library'} aria-pressed={c.saved} onClick={() => app.toggleSaved(c.id)}><Bookmark size={17} fill={c.saved ? 'currentColor' : 'none'} /></button>
        {c.mediaUrl && <button className="pill" onClick={() => app.saveFile(c)}><Download size={15} />Save to gallery</button>}
        <button className="pill" onClick={() => app.reuse(c)}><Pencil size={15} />Change</button>
        <button className="primary" onClick={() => app.again(c)}><RotateCcw size={16} />Generate again</button>
      </>} />
  )
}

export function Stage({ job }: { job: Job }) {
  const { cancel, retry, missing, setBlocked } = useApp()
  if (job.stage === 'check') return <CheckPrompt key={job.attempt} job={job} />
  if (job.stage === 'done') return <Result creation={job.creation} />
  const { req } = job, image = req.kind === 'image'
  const refined = job.stage === 'refining' || job.refined === req.prompt ? undefined : job.refined
  const yours = <Yours prompt={req.prompt} files={req.attachments} />
  const stop = <button className="pill" onClick={cancel}>Cancel</button>

  if (job.stage === 'failed') return (
    <Frame name={`failed ${req.kind}`} label="That did not work" role="alert" onClose={cancel}
      view={<TriangleAlert className="oops" size={46} strokeWidth={1.6} />} caption={<><h2>That did not work</h2><p>{job.message}</p></>}
      words={<>{yours}<Told text={refined} lyrics={job.lyrics} /></>}
      foot={<><button className="pill" onClick={cancel}>Close</button>{missing.length > 0 && <button className="pill" onClick={() => setBlocked(true)}><Wrench size={15} />See what is missing</button>}<button className="primary" onClick={() => retry(job)}><RotateCcw size={16} />Try again</button></>} />
  )
  if (job.stage === 'refining') return (
    <Frame name={`refining ${req.kind}`} label="Refining your prompt" onClose={cancel}
      view={<Dream kind={req.kind} settings={req.settings} awake={false} />} caption={<h2>Refining your prompt</h2>}
      words={<>{yours}<div className="told"><h3>Refined prompt</h3><div className="hush" aria-hidden="true"><i /><i /><i /></div></div></>} foot={stop} />
  )
  const { stage, value, max } = job.progress
  return (
    <Frame name={`making ${req.kind}`} label={image ? 'Creating your image' : 'Creating your music'} onClose={cancel}
      live={{ '--done': stage === 'finishing' ? 1 : stage === 'creating' && max ? value / max : 0 } as CSSProperties}
      view={<Dream kind={req.kind} settings={req.settings} awake />} caption={<h2>{image ? 'Creating your image' : 'Creating your music'}</h2>}
      words={<>{yours}<Told text={refined} lyrics={job.lyrics} /></>} foot={stop} />
  )
}
