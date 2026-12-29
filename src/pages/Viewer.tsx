import { ArrowLeft, Bookmark, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { Art, useTrueSize, Wave } from '../components/Art'
import { Copy } from '../components/Copy'
import { Player } from '../components/Player'
import { Save } from '../components/Save'
import { agentById } from '../lib/agents'
import { modelName } from '../lib/models'
import type { Creation } from '../lib/types'
import { useApp } from '../store'

const Text = ({ title, text, copy, lyrics }: { title: string; text: string; copy: string; lyrics?: boolean }) => (
  <section><header><h3>{title}</h3><Copy text={text} label={copy} /></header><p className={lyrics ? 'lyrics' : ''}>{text}</p></section>
) as ReactNode

/** One saved creation, looked at inside the library. Nothing here starts a new one. */
export function Viewer({ c, list, onGo, onClose }: { c: Creation; list: Creation[]; onGo: (c: Creation) => void; onClose: () => void }) {
  const app = useApp(), at = list.findIndex(x => x.id === c.id), top = useRef<HTMLDivElement>(null), strip = useRef<HTMLUListElement>(null)
  const go = (by: number) => { if (list.length > 1) onGo(list[(at + by + list.length) % list.length]) }
  useEffect(() => { top.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    // Moves the strip only: scrolling into view would also drag the page down on a phone.
    const row = strip.current, on = row?.querySelector<HTMLElement>('.on')
    if (row && on) row.scrollTo({ left: on.offsetLeft - row.offsetLeft - (row.clientWidth - on.clientWidth) / 2, behavior: 'smooth' })
    top.current?.closest('.page')?.scrollTo({ top: 0 })
  }, [c.id])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || (e.target instanceof HTMLElement && e.target.closest('input, textarea, [role=slider]'))) return
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  })
  const { w, h, onLoadCapture } = useTrueSize(c), image = c.kind === 'image'
  return (
    <div className={`viewer ${c.kind}`} ref={top} tabIndex={-1} aria-label={c.prompt}>
      <header className="viewer-top">
        <button className="pill" onClick={onClose}><ArrowLeft size={16} />Library</button>
        <span>{list.length > 1 && `${at + 1} of ${list.length}`}</span>
      </header>
      <div className="show" key={c.id}>
        <div className="exhibit">
          {image ? <>
            <div className="aura" aria-hidden="true"><Art c={c} w={96} h={96} /></div>
            <div className="hang"><div className="pic sized" onLoadCapture={onLoadCapture} style={{ '--r': w / h } as CSSProperties}><Art c={c} w={900} h={Math.round((900 * h) / w)} /></div></div>
          </> : <div className="record"><Wave seed={c.seed} bars={72} /><Player c={c} /></div>}
          {list.length > 1 && <><button className="turnpage prev" aria-label="Previous" onClick={() => go(-1)}><ChevronLeft size={24} /></button><button className="turnpage next" aria-label="Next" onClick={() => go(1)}><ChevronRight size={24} /></button></>}
        </div>
        <aside className="card notes">
          <div className="notes-text">
            <Text title="Your prompt" text={c.prompt} copy="Copy prompt" />
            {c.refined !== c.prompt && <Text title="Refined prompt" text={c.refined} copy="Copy refined prompt" />}
            {c.lyrics && <Text title="Lyrics" text={c.lyrics} copy="Copy lyrics" lyrics />}
            <dl><div><dt>Made</dt><dd>{new Date(c.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</dd></div>
              <div><dt>Agent</dt><dd>{agentById(c.agentId).name}</dd></div>
              <div><dt>Model</dt><dd>{c.model ?? modelName(c.modelId)}</dd></div>
              {c.requestedSeed !== undefined && <div><dt>Effective seed</dt><dd>{c.effectiveSeed ?? 'Unreported'}</dd></div>}
              {c.duration != null && <div><dt>Duration</dt><dd>{c.duration.toFixed(1)} s</dd></div>}
              {image && <div><dt>Size</dt><dd>{w} × {h}</dd></div>}</dl>
          </div>
          <footer>
            <button className="pill" onClick={() => app.toggleSaved(c.id)}><Bookmark size={15} fill="currentColor" />Remove from library</button>
            <Save c={c} look="primary" />
          </footer>
        </aside>
      </div>
      {list.length > 1 && <ul className="strip" ref={strip}>{list.map(x => <li key={x.id}><button className={x.id === c.id ? 'on' : ''} aria-label={x.prompt} aria-current={x.id === c.id} title={x.prompt} onClick={() => onGo(x)}>{x.kind === 'image' ? <Art c={x} w={120} h={120} /> : <Wave seed={x.seed} bars={14} />}</button></li>)}</ul>}
    </div>
  )
}
