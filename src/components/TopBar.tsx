import { Minus, Moon, Search, Square, Sun, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AGENTS } from '../lib/agents'
import * as win from '../lib/desktop'
import { MODELS } from '../lib/models'
import { useApp, type Page } from '../store'

interface Hit { key: string; label: string; hint: string; go: () => void }

export function TopBar({ full, onToggleFull }: { full: boolean; onToggleFull: () => void }) {
  const app = useApp()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(0)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus() } }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  const term = q.trim().toLowerCase(), match = (s: string) => s.toLowerCase().includes(term)
  const hits: Hit[] = !term ? [] : [
    ...(['home', 'library', 'recent', 'agents', 'models', 'settings', 'about'] as Page[]).filter(match).map(p => ({ key: p, label: p[0].toUpperCase() + p.slice(1), hint: 'Page', go: () => app.setPage(p) })),
    ...AGENTS.filter(a => match(a.name + ' ' + a.makes)).map(a => ({ key: a.id, label: a.name, hint: a.kind === 'image' ? 'Image agent' : 'Song agent', go: () => { app.pickAgent(a.id); app.setPage('home') } })),
    ...MODELS.filter(m => match(m.name)).map(m => ({ key: m.id, label: m.name, hint: 'Model', go: () => app.setPage('models') })),
    ...app.creations.filter(c => match(c.prompt)).map(c => ({ key: c.id, label: c.prompt, hint: c.kind === 'image' ? 'Image' : 'Music', go: () => app.open(c) })),
  ].slice(0, 7)
  const choose = (h?: Hit) => { if (!h) return; h.go(); setQ(''); setOpen(false); input.current?.blur() }

  return (
    <header className="topbar" data-tauri-drag-region>
      <div className="search">
        <Search size={17} />
        <input ref={input} id="search" value={q} placeholder="Search anything..." aria-label="Search" autoComplete="off" role="combobox" aria-expanded={open && !!term} aria-controls="hits"
          onChange={e => { setQ(e.target.value); setOpen(true); setAt(0) }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(i + 1, hits.length - 1)) }
            if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)) }
            if (e.key === 'Enter') choose(hits[at])
            if (e.key === 'Escape') { setQ(''); e.currentTarget.blur() }
          }} />
        {open && term && (
          <ul className="hits pop" id="hits" role="listbox">
            {hits.map((h, i) => <li key={h.key} role="option" aria-selected={i === at} className={i === at ? 'at' : ''} onMouseEnter={() => setAt(i)} onMouseDown={e => { e.preventDefault(); choose(h) }}><span>{h.label}</span><small>{h.hint}</small></li>)}
            {!hits.length && <li className="none">Nothing found for “{q}”</li>}
          </ul>
        )}
      </div>
      <div className="right">
        <div className="themes" role="group" aria-label="Appearance">
          <button className={app.theme === 'light' ? 'on' : ''} aria-pressed={app.theme === 'light'} onClick={() => app.set({ theme: 'light' })}><Sun size={17} /><span>Light</span></button>
          <button className={app.theme === 'dark' ? 'on' : ''} aria-pressed={app.theme === 'dark'} onClick={() => app.set({ theme: 'dark' })}><Moon size={17} /><span>Dark</span></button>
        </div>
        <div className="winbtns">
          <button aria-label="Minimize" title={win.desktop ? 'Minimize' : 'Works in the desktop app'} disabled={!win.desktop} onClick={win.minimize}><Minus size={18} /></button>
          <button aria-label={full ? 'Restore' : 'Maximize'} title={full ? 'Restore' : 'Maximize'} onClick={win.desktop ? win.toggleMaximize : onToggleFull}><Square size={14} strokeWidth={2.4} /></button>
          <button className="x" aria-label="Close" title={win.desktop ? 'Close' : 'Works in the desktop app'} disabled={!win.desktop} onClick={win.close}><X size={18} /></button>
        </div>
      </div>
    </header>
  )
}
