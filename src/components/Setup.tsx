import { AudioLines, AudioWaveform, Check, ChevronDown, Cloud, Cpu, ExternalLink, KeyRound, Palette, PartyPopper, Play, Server, type LucideIcon } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { HF_MUSIC } from '../lib/models'
import { tellHelper, type Service, type ServiceId, type Step } from '../lib/setup'
import { useApp } from '../store'
import { Copy } from './Copy'

const ICON: Record<ServiceId, LucideIcon> = { api: Server, ollama: Cpu, gateway: Cloud, comfy: Palette, hf: AudioWaveform }

/** A key for FreeLLMAPI or Hugging Face. The API keeps it on this computer and never shows it again. */
function KeyForm({ hub }: { hub?: boolean }) {
  const { helper, cloud, catalog, recheck } = useApp()
  const [key, setKey] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState(''), [change, setChange] = useState(false)
  if (!helper) return <p className="tip">Close WineWood and open it again to add the key here.</p>
  const tell = async (value: string) => {
    setBusy(true); setError('')
    const wrong = await tellHelper(hub ? { hf: value } : { key: value })
    setBusy(false); setError(wrong)
    if (!wrong) { setKey(''); setChange(false); recheck() }
  }
  const saved = hub ? catalog.hf && helper.hf : (cloud === 'ok' || cloud === 'empty') && helper.gateway
  if (saved && saved.key && !change) return (
    <div className="kept"><KeyRound size={15} /><span>Key ending in <b>{saved.end}</b></span>
      <button className="link" onClick={() => setChange(true)}>Change</button><button className="link" disabled={busy} onClick={() => void tell('')}>Remove</button></div>
  )
  return (
    <form className="keyform" onSubmit={(e: FormEvent) => { e.preventDefault(); if (key.trim() && !busy) void tell(key) }}>
      <input type="password" autoComplete="off" spellCheck={false} aria-label={hub ? 'Hugging Face key' : 'FreeLLMAPI key'} placeholder={hub ? 'hf_…' : 'freellmapi-…'} value={key} onChange={e => { setKey(e.target.value); setError('') }} />
      <button className="primary" disabled={!key.trim() || busy}>{busy ? 'Checking…' : 'Connect'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}

function ComfyConnect() {
  const { recheck } = useApp()
  const [error, setError] = useState(''), [busy, setBusy] = useState(false)
  return <div className="links"><button className="pill" disabled={busy} onClick={async () => { setBusy(true); setError(await tellHelper({ comfy: true })); setBusy(false); recheck() }}>{busy ? 'Connecting…' : 'Connect ComfyUI'}</button>{error && <p role="alert">{error}</p>}</div>
}

const StepRow = ({ s, n }: { s: Step; n: number }) => (
  <li className={s.done ? 'step done' : 'step'}>
    <span className="num">{s.done ? <Check size={13} strokeWidth={3} aria-label="Done" /> : n}</span>
    <div><p>{s.text}</p>
      {s.copy && !s.done && <div className="command"><code>{s.copy}</code><Copy text={s.copy} label="Copy" /></div>}
      {s.links && !s.done && <div className="links">{s.links.map(([label, href]) => <a key={href} className="pill" href={href} target="_blank" rel="noreferrer">{label}<ExternalLink size={13} /></a>)}</div>}
      {s.part === 'key' && <KeyForm />}{s.part === 'hf' && <KeyForm hub />}{s.part === 'comfy' && <ComfyConnect />}</div>
  </li>
)

export function ServiceCard({ s, open: first, needed }: { s: Service; open: boolean; needed?: boolean }) {
  const [open, setOpen] = useState(first), Icon = ICON[s.id]
  useEffect(() => setOpen(first), [first])
  return (
    <li className={`svc ${s.ok ? 'ok' : needed ? 'todo' : 'spare'}${open ? '' : ' shut'}`}>
      <button className="svc-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="face"><Icon size={19} /></span>
        <span className="who"><b>{s.name}</b><small>{s.does}</small></span>
        <span className="state"><i />{s.now}</span><ChevronDown size={17} className="turn" />
      </button>
      <div className="fold" inert={!open}><div><ol>{s.steps.map((x, i) => <StepRow key={x.text} s={x} n={i + 1} />)}</ol></div></div>
    </li>
  )
}

/** Opens when Generate is pressed before everything it needs is there. */
export function MissingDialog() {
  const app = useApp()
  const { blocked, setBlocked, missing, kind } = app
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (blocked) ref.current?.showModal(); else ref.current?.close() }, [blocked])
  const leave = (then?: () => void) => { setBlocked(false); then?.() }
  const n = missing.length
  return (
    <dialog ref={ref} className="card missing" aria-label="What is missing" onClose={() => setBlocked(false)}>
      {blocked && <>
        <span className="face big">{n ? kind === 'image' ? <Palette size={24} /> : <AudioLines size={24} /> : <PartyPopper size={24} />}</span>
        <h2>{n ? `${n === 1 ? 'One thing is' : `${n} things are`} missing` : 'Everything is ready'}</h2>
        <p className="lead">{n ? `Set ${n === 1 ? 'this' : 'these'} up to make your ${kind === 'image' ? 'image' : 'music'}. Your prompt stays in the box, and this list updates on its own.` : 'You can make it now.'}</p>
        <ul>{missing.map((m, i) => ('steps' in m
          ? <ServiceCard key={m.id} s={m} open={i === 0} needed />
          : <li key={m.id} className="svc todo"><div className="svc-head"><span className="face">{m.id === 'refiner' ? <Cpu size={19} /> : <Palette size={19} />}</span>
            <span className="who"><b>{m.id === 'refiner' ? 'Choose a prompt refiner' : `Choose ${m.kind === 'image' ? 'an image' : 'a music'} model`}</b><small>{m.id === 'refiner' ? 'It improves your prompt before the image or music is made' : 'It makes the result'}</small></span>
            <button className="primary" onClick={() => leave(() => app.setMenu(m.id))}>Choose</button></div></li>))}</ul>
        <footer>
          {missing.some(m => m.id === 'comfy') && kind === 'image' && <button className="link" onClick={() => app.useModel('image', 'cloud:')}>Use cloud images instead</button>}
          {missing.some(m => m.id === 'comfy') && kind === 'music' && <button className="link" onClick={() => app.useModel('music', HF_MUSIC)}>Make music in the cloud instead</button>}
          {missing.some(m => m.id === 'gateway' || m.id === 'ollama') && app.settings.refine && !(app.model[kind].startsWith('cloud:') && app.llm === 'api') && <button className="link" onClick={() => app.setSettings({ refine: false })}>Skip refining</button>}
          <button className="pill" onClick={() => leave()}>{n ? 'Not now' : 'Close'}</button>
          {!n && <button className="primary" autoFocus onClick={() => leave(app.submit)}><Play size={16} fill="currentColor" />Generate</button>}
        </footer></>}
    </dialog>
  )
}
