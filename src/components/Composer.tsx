import { FileText, Image, Music, Play, Plus, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ChangeEvent } from 'react'
import type { Attachment, Kind } from '../lib/types'
import { useApp } from '../store'
import { Glide } from './Glide'
import { AgentPicker, ModelPicker } from './Pickers'
import { usePopover } from './usePopover'

const KINDS: [Kind, string, typeof Image][] = [['image', 'Image generation', Image], ['music', 'Music generation', Music]]

function Attach() {
  const { kind, files, setFiles } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  const photo = useRef<HTMLInputElement>(null), doc = useRef<HTMLInputElement>(null)
  const add = (type: Attachment['type']) => (e: ChangeEvent<HTMLInputElement>) => {
    const room = type === 'photo' ? 2 - files.filter(f => f.type === 'photo').length : 20
    const list = [...(e.target.files ?? [])].slice(0, room).map(f => ({ id: crypto.randomUUID(), name: f.name, file: f, type, url: type === 'photo' ? URL.createObjectURL(f) : undefined }))
    setFiles([...files, ...list]); setOpen(false); e.target.value = ''
  }
  const full = files.filter(f => f.type === 'photo').length >= 2
  return (
    <div className="attach" ref={ref}>
      <button className="plus" aria-label="Attach" title="Attach" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}><Plus size={22} /></button>
      {shown && (
        <div {...menu} className={`${menu.className} attach-menu`}>
          {kind === 'image' && <button className="row" disabled={full} onClick={() => photo.current?.click()}><Image size={18} /><span><b>Photo</b><small>{full ? 'Two photos at most' : 'Edit one, or add two to merge or follow'}</small></span></button>}
          <button className="row" onClick={() => doc.current?.click()}><FileText size={18} /><span><b>Document</b><small>TXT or MD for prompt refinement</small></span></button>
        </div>
      )}
      <input ref={photo} id="photo-file" type="file" accept="image/*" multiple hidden onChange={add('photo')} />
      <input ref={doc} id="doc-file" type="file" accept=".txt,.md" multiple hidden onChange={add('document')} />
    </div>
  )
}

export function Composer({ panel, onPanel }: { panel: boolean; onPanel: () => void }) {
  const app = useApp()
  const { kind, prompt, setPrompt, files, setFiles, photoMode, setMode, job, submit } = app
  const box = useRef<HTMLTextAreaElement>(null)
  const busy = job?.stage === 'refining' || job?.stage === 'making'
  useEffect(() => { if (matchMedia('(pointer: fine)').matches) box.current?.focus({ preventScroll: true }) }, [])
  // The box is two lines tall and grows with the text, up to the limit set in the stylesheet.
  useLayoutEffect(() => {
    const el = box.current!, was = el.style.height
    el.style.transition = 'none'; el.style.height = '0'
    const tall = el.scrollHeight
    el.style.height = was; void el.offsetHeight; el.style.transition = ''; el.style.height = `${tall}px`
  }, [prompt, kind])
  const shown = files.filter(f => kind === 'image' || f.type === 'document')
  const drop = (f: Attachment) => { if (f.url) URL.revokeObjectURL(f.url); setFiles(files.filter(x => x !== f)) }

  return (
    <>
      <Attach />
      <section className="card composer" aria-label="Prompt" onClick={e => { if (e.target === e.currentTarget) box.current?.focus() }}>
        <div className="write">
          <Sparkles className="spark" size={25} fill="currentColor" strokeWidth={1.2} />
          <textarea ref={box} id="prompt" value={prompt} aria-label="Your prompt" onChange={e => setPrompt(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !busy) { e.preventDefault(); submit() } }}
            placeholder={`Enter your prompt...\ne.g.  ${kind === 'image' ? 'A beautiful sunset over the mountains' : 'A birthday song for my sister, she loves cricket'}`} />
        </div>
        {shown.length > 0 && (
          <div className="files">
            {shown.map(f => <span key={f.id} className="file">{f.url ? <img src={f.url} alt="" /> : <FileText size={16} />}<span>{f.name}</span><button aria-label={`Remove ${f.name}`} onClick={() => drop(f)}><X size={13} /></button></span>)}
            {photoMode === 'edit' && <small>Describe what to change in this photo.</small>}
            {photoMode && photoMode !== 'edit' && (
              <Glide className="seg small" role="group" aria-label="What to do with the photos">
                <button className={photoMode === 'merge' ? 'on' : ''} onClick={() => setMode('merge')}>Merge both</button>
                <button className={photoMode === 'reference' ? 'on' : ''} onClick={() => setMode('reference')}>Second is a reference</button>
              </Glide>
            )}
          </div>
        )}
        <div className="bar">
          <Glide className="kinds" role="group" aria-label="What to create">
            {KINDS.map(([k, label, Icon]) => <button key={k} className={kind === k ? 'on' : ''} aria-label={label} title={label} aria-pressed={kind === k} onClick={() => app.set({ kind: k })}><Icon size={18} /></button>)}
          </Glide>
          <div className="actions">
            <button className="pill opt" aria-expanded={panel} onClick={onPanel} title={panel ? 'Hide settings' : 'Show settings'}><SlidersHorizontal size={16} /><span>Options</span></button>
            <span title="Agent integration coming soon"><AgentPicker /></span>
            <ModelPicker />
            <button className="primary" disabled={!prompt.trim() || busy} onClick={submit} title="Ctrl + Enter"><Play size={16} fill="currentColor" />Generate</button>
          </div>
        </div>
      </section>
    </>
  )
}
