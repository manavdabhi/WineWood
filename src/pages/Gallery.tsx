import { FileX, Bookmark, Image, Music, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Art, Wave } from '../components/Art'
import { Copy } from '../components/Copy'
import { Glide } from '../components/Glide'
import { Save } from '../components/Save'
import { agentById } from '../lib/agents'
import type { Creation, Kind } from '../lib/types'
import { useApp } from '../store'
import { call } from '../lib/engine'
import { Viewer } from './Viewer'

const when = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000)
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

function Item({ c, onLook }: { c: Creation; onLook?: () => void }) {
  const app = useApp()
  return (
    <li className="card item">
      <button className="thumb" aria-label={`Open: ${c.prompt}`} onClick={() => (onLook ? onLook() : app.open(c))}>
        {c.kind === 'image' ? <Art c={c} w={480} h={270} /> : <Wave seed={c.seed} />}
        <span className="badge">{c.kind === 'image' ? <Image size={14} /> : <Music size={14} />}</span>
      </button>
      <div className="info"><b title={c.prompt}>{c.prompt}</b><small>{agentById(c.agentId).name} agent, {when(c.at)}</small></div>
      <div className="tools">
        <Save c={c} look="icon" />
        <button className="icon" title={c.saved ? 'Remove from library' : 'Save to library'} aria-label={c.saved ? 'Remove from library' : 'Save to library'} aria-pressed={c.saved} onClick={() => app.toggleSaved(c.id)}><Bookmark size={16} fill={c.saved ? 'currentColor' : 'none'} /></button>
        {onLook ? <Copy className="icon" text={c.prompt} label="Copy prompt" /> : <>
        <button className="icon" title="Generate again" aria-label="Generate again" onClick={() => app.again(c)}><RotateCcw size={16} /></button>
        <button className="icon" title="Change the prompt" aria-label="Change the prompt" onClick={() => app.reuse(c)}><Pencil size={16} /></button>
        </>}
        <button className="icon" title="Remove from history" aria-label="Remove from history" onClick={() => app.remove(c.id)}><Trash2 size={16} /></button>
        {c.mediaUrl && <button className="icon" title="Delete local output file" aria-label="Delete local output file" onClick={() => {
          if (window.confirm('Permanently delete this local output file and its history entry?')) void app.deleteFile(c.id)
        }}><FileX size={16} /></button>}
      </div>
    </li>
  )
}

export function Gallery({ savedOnly = false }: { savedOnly?: boolean }) {
  const { creations, setPage } = useApp()
  const [show, setShow] = useState<Kind | 'all'>('all'), [look, setLook] = useState('')
  const [bytes, setBytes] = useState<number | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    call<{ bytes: number }>('/storage', controller.signal).then(x => setBytes(x.bytes)).catch(() => {})
    return () => controller.abort()
  }, [creations])
  const list = creations.filter(c => (!savedOnly || c.saved) && (show === 'all' || c.kind === show))
  const seen = savedOnly ? list.find(c => c.id === look) : undefined
  if (seen) return <Viewer c={seen} list={list} onGo={c => setLook(c.id)} onClose={() => setLook('')} />
  return (
    <div className="inner">
      <div className="title"><div><h1>{savedOnly ? 'Library' : 'Recent Creations'}</h1><p>{savedOnly ? 'The ones you chose to keep.' : 'Everything you made, newest first.'} {bytes !== null && 'Local outputs: ' + (bytes / 1048576).toFixed(1) + ' MiB.'}</p></div>
        <Glide className="seg" role="group" aria-label="Show">{([['all', 'All'], ['image', 'Images'], ['music', 'Music']] as const).map(([v, t]) => <button key={v} className={show === v ? 'on' : ''} aria-pressed={show === v} onClick={() => setShow(v)}>{t}</button>)}</Glide></div>
      {list.length ? <ul className="grid swap" key={show}>{list.map(c => <Item key={c.id} c={c} onLook={savedOnly ? () => setLook(c.id) : undefined} />)}</ul>
        : <div className="card empty"><p>{savedOnly ? 'Nothing saved here yet. Use the bookmark on any creation to keep it.' : 'Nothing here yet. Your creations will appear as you make them.'}</p><button className="primary" onClick={() => setPage('home')}>Create something</button></div>}
    </div>
  )
}
