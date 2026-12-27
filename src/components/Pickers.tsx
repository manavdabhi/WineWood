import { Check, ChevronDown, Box } from 'lucide-react'
import { AGENTS, agentById } from '../lib/agents'
import { details, modelName } from '../lib/models'
import { useApp } from '../store'
import { usePopover } from './usePopover'

export function AgentPicker() {
  const { kind, agent, pickAgent } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  const now = agentById(agent[kind]), Icon = now.icon
  return (
    <div className="picker" ref={ref}>
      <button className="pill" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} title="Choose agent"><Icon size={16} /><span><em>Agent</em>{now.name}</span><ChevronDown size={14} className="turn" /></button>
      {shown && (
        <div {...menu} className={`${menu.className} agents-menu`} role="dialog" aria-label="Choose agent">
          <h3>{kind === 'image' ? 'Image agents' : 'Song agents'}</h3>
          <div className="agent-grid">
            {AGENTS.filter(a => a.kind === kind).map(a => (
              <button key={a.id} className={a.id === now.id ? 'tile on' : 'tile'} aria-pressed={a.id === now.id} title={a.makes} onClick={() => { pickAgent(a.id); setOpen(false) }}><a.icon size={21} /><span>{a.name}</span></button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function ModelPicker() {
  const { kind, model, pick, catalog, scanning, setPage, photoMode, cloudImage } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  return (
    <div className="picker" ref={ref}>
      <button className="pill" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} title="Choose model">
        <Box size={16} /><span style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}><em>Model</em>{modelName(model[kind])}</span><ChevronDown size={14} className="turn" />
      </button>
      {shown && <div {...menu} className={menu.className + ' models-menu'} style={{ maxHeight: '55vh', overflowY: 'auto' }} role="dialog" aria-label="Choose model">
        <h3>{scanning ? 'Checking device…' : 'ComfyUI'}</h3>
        {catalog.models.filter(m => m.kind === kind).map(m => (
          <button key={m.id} className="row" disabled={scanning || m.workflow === 'unsupported' || (!!photoMode && !m.photos)}
            onClick={() => { pick(m); setOpen(false) }}>
            <span style={{ overflowWrap: 'anywhere' }}><b>{m.name}</b><small>{details(m)}</small></span>
            {m.id === model[kind] && <Check size={16} />}
          </button>
        ))}
        {kind === 'image' && <button className="row" onClick={() => { cloudImage(''); setOpen(false) }}>
          <span><b>FreeLLMAPI · Auto</b><small>Sends prompt and photos to the cloud</small></span>
        </button>}
        <button className="link" onClick={() => { setOpen(false); setPage('models') }}>Manage models</button>
      </div>}
    </div>
  )
}
