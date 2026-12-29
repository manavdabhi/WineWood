import { FileText, Image, Music, Play, Plus, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, type ChangeEvent } from 'react'
import type { Attachment, Kind } from '../lib/types'
import { useApp } from '../store'
import { Glide } from './Glide'
import { AgentPicker, ModelPicker, RefinerPicker } from './Pickers'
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

const IDEAS: Record<Kind, string[]> = {
  image: ['A beautiful sunset over the mountains', 'A cozy cafe on a rainy street', 'Biryani on a brass plate, top view', 'A fox in a snowy forest at dawn', 'Logo for a small flower shop'],
  music: ['A birthday song for my sister', 'Soft piano for a rainy evening', 'A road trip song with big drums', 'Lofi beats for late study nights', 'A slow love song with guitar'],
}
/** Types example prompts into the empty box, one after another. */
function useIdeas(box: React.RefObject<HTMLTextAreaElement | null>, kind: Kind, empty: boolean) {
  useEffect(() => {
    const show = (t: string) => { if (box.current) box.current.placeholder = `Enter your prompt...\ne.g.  ${t}` }
    const list = IDEAS[kind]
    show(list[0])
    if (!empty || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let idea = 0, n = list[0].length, back = false, t = 0
    const tick = () => {
      let wait = back ? 16 : 46
      if (!back && n === list[idea].length) { back = true; wait = 2600 }
      else if (back && n === 0) { back = false; idea = (idea + 1) % list.length; wait = 260 }
      else { n += back ? -1 : 1; show(list[idea].slice(0, n)) }
      t = window.setTimeout(tick, wait)
    }
    tick()
    return () => clearTimeout(t)
  }, [box, kind, empty])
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
  useIdeas(box, kind, !prompt)
  const shown = files.filter(f => kind === 'image' || f.type === 'document')
  const drop = (f: Attachment) => { if (f.url) URL.revokeObjectURL(f.url); setFiles(files.filter(x => x !== f)) }

  return (
    <>
      <Attach />
      <section className={busy ? 'card composer busy-box' : 'card composer'} aria-label="Prompt" onClick={e => { if (e.target === e.currentTarget) box.current?.focus() }}>
        <span className="halo" aria-hidden="true"><i /></span>
        <div className="write">
          <Sparkles className="spark" size={25} fill="currentColor" strokeWidth={1.2} />
          <textarea ref={box} id="prompt" value={prompt} aria-label="Your prompt" onChange={e => setPrompt(e.target.value)}
            enterKeyHint="send"
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit() } }} />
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
            <RefinerPicker />
            <ModelPicker />
            <button className="primary" disabled={!prompt.trim() || busy} onClick={submit} title="Enter to generate, Shift + Enter for a new line"><Play size={16} fill="currentColor" />Generate</button>
          </div>
        </div>
      </section>
    </>
  )
}
