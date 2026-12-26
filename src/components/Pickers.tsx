import { Check, ChevronDown, Box } from 'lucide-react'
import { AGENTS, agentById } from '../lib/agents'
import { FIT_LABEL, MODELS, modelById } from '../lib/models'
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
  const { kind, model, pickModel, why, fitOf, setPage } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  const now = modelById(model[kind])
  return (
    <div className="picker" ref={ref}>
      <button className="pill" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} title="Choose model"><Box size={16} /><span><em>Model</em>{now.name}</span><ChevronDown size={14} className="turn" /></button>
      {shown && (
        <div {...menu} className={`${menu.className} models-menu`} role="dialog" aria-label="Choose model">
          <h3>{kind === 'image' ? 'Image models' : 'Music models'}</h3>
          {MODELS.filter(m => m.kind === kind).map(m => {
            const no = why(m.id), f = fitOf(m.id)
            return (
              <button key={m.id} className={m.id === now.id ? 'row on' : 'row'} disabled={!!no} aria-pressed={m.id === now.id} onClick={() => { pickModel(kind, m.id); setOpen(false) }}>
                <span><b>{m.name}</b><small>{no ?? m.blurb}</small></span>
                {f !== 'unknown' && !no && <i className={`fit ${f}`}>{FIT_LABEL[f]}</i>}
                {m.id === now.id && <Check size={16} />}
              </button>
            )
          })}
          <button className="link" onClick={() => { setOpen(false); setPage('models') }}>Manage models</button>
        </div>
      )}
    </div>
  )
}
