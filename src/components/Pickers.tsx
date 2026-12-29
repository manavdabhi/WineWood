import { Check, ChevronDown, Box, WandSparkles } from 'lucide-react'
import { useEffect } from 'react'
import { AGENTS, agentById } from '../lib/agents'
import { HF_MUSIC, details, modelName, warning } from '../lib/models'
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

/** Opens this picker when something else, such as the list of missing things, asks for it. */
function useAsked(name: 'refiner' | 'model', setOpen: (v: boolean) => void) {
  const { menu, setMenu } = useApp()
  useEffect(() => { if (menu === name) { setOpen(true); setMenu(null) } }, [menu]) // eslint-disable-line react-hooks/exhaustive-deps
}
const Row = ({ on, name, note, onPick, disabled }: { on: boolean; name: string; note: string; onPick: () => void; disabled?: boolean }) => (
  <button className={on ? 'row on' : 'row'} aria-pressed={on} disabled={disabled} onClick={onPick}><span style={{ overflowWrap: 'anywhere' }}><b>{name}</b><small>{note}</small></span>{on && <Check size={16} />}</button>
)
const SetUp = ({ text, onGo }: { text: string; onGo: () => void }) => <div className="none"><span>{text}</span><button className="pill" onClick={onGo}>Set up</button></div>

/** Who improves the prompt: a model on this computer, one in the cloud, or nobody. */
export function RefinerPicker() {
  const { llm, ollama, provider, settings, setSettings, set, pick, catalog, scanning, cloud, cloudModels, setPage } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  useAsked('refiner', setOpen)
  const local = catalog.models.filter(m => m.kind === 'llm'), here = settings.refine && llm === 'local', there = settings.refine && llm === 'api'
  const done = () => setOpen(false), setUp = () => { done(); setPage('settings') }
  const web = (id: string) => { set({ llm: 'api', provider: id }); setSettings({ refine: true }); done() }
  return (
    <div className="picker refiner" ref={ref}>
      <button className="pill" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} title="Choose who refines your prompt">
        <WandSparkles size={16} /><span><em>Refiner</em>{!settings.refine ? 'Off' : here ? ollama || 'Choose refiner' : provider || 'Cloud'}</span><ChevronDown size={14} className="turn" />
      </button>
      {shown && <div {...menu} className={menu.className + ' models-menu'} role="dialog" aria-label="Choose prompt refiner">
        <h3>On this computer, with Ollama</h3>
        {local.map(m => <Row key={m.id} on={here && ollama === m.id} name={m.name} note={!m.memory ? 'Memory needs unknown' : `Needs about ${m.memory} GB${!catalog.device.vram ? '' : warning(m, catalog.device) ? ', may run slowly here' : ', runs well here'}`} onPick={() => { setSettings({ refine: true }); pick(m); done() }} />)}
        {!local.length && (scanning ? <p className="none">Looking for models…</p> : <SetUp text="No Ollama models found" onGo={setUp} />)}
        <h3>In the cloud, with FreeLLMAPI</h3>
        {cloud === 'ok' || cloud === 'unknown' || there ? <Row on={there && !provider} name="Auto" note="Uses the first one available" onPick={() => web('')} /> : null}
        {cloud === 'ok' ? cloudModels.map(id => <Row key={id} on={there && provider === id} name={id} note="Sends your prompt to the cloud" onPick={() => web(id)} />) : cloud !== 'unknown' && <SetUp text="Not connected yet" onGo={setUp} />}
        <h3>No refining</h3>
        <Row on={!settings.refine} name="Off" note="Uses your prompt exactly as you wrote it" onPick={() => { setSettings({ refine: false }); done() }} />
      </div>}
    </div>
  )
}

export function ModelPicker() {
  const { kind, model, pick, catalog, scanning, setPage, photoMode, useModel, cloud } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  useAsked('model', setOpen)
  const local = catalog.models.filter(m => m.kind === kind), now = model[kind], web = now.startsWith('cloud:')
  const done = () => setOpen(false), setUp = () => { done(); setPage('settings') }
  return (
    <div className="picker" ref={ref}>
      <button className="pill" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)} title={`Choose what makes the ${kind === 'image' ? 'image' : 'music'}`}>
        <Box size={16} /><span><em>Model</em>{modelName(now)}</span><ChevronDown size={14} className="turn" />
      </button>
      {shown && <div {...menu} className={menu.className + ' models-menu'} role="dialog" aria-label="Choose model">
        <h3>On this computer, with ComfyUI</h3>
        {local.map(m => <Row key={m.id} on={m.id === now} name={m.name} note={details(m)} disabled={m.workflow === 'unsupported' || (!!photoMode && !m.photos)} onPick={() => { pick(m); done() }} />)}
        {!local.length && (scanning ? <p className="none">Looking for models…</p> : <SetUp text={`No ${kind} models found`} onGo={setUp} />)}
        {kind === 'music' && <><h3>In the cloud, with Hugging Face</h3>
          <Row on={now === HF_MUSIC} name="ACE-Step 1.5" note="Free every day. Songs with voice, or music only" onPick={() => { useModel('music', HF_MUSIC); done() }} />
          {!scanning && !catalog.hf && <SetUp text="Needs your free key" onGo={setUp} />}
          <h3>In the cloud, with FreeLLMAPI</h3>
          {web ? <Row on name={now.slice(6)} note="The one you named in Models" onPick={done} /> : <Row on={false} name="Another music model" note="Name it in Models first" onPick={() => { done(); setPage('models') }} />}
          {web && cloud !== 'ok' && cloud !== 'unknown' && <SetUp text="Not connected yet" onGo={setUp} />}</>}
        {kind === 'image' && <><h3>In the cloud, with FreeLLMAPI</h3>
          <Row on={web && now === 'cloud:'} name="Auto" note="Sends your prompt and photos to the cloud" onPick={() => { useModel('image', 'cloud:'); done() }} />
          {web && now !== 'cloud:' && <Row on name={now.slice(6)} note="The one you named in Models" onPick={done} />}
          {cloud !== 'ok' && cloud !== 'unknown' && <SetUp text="Not connected yet" onGo={setUp} />}</>}
        <button className="link" onClick={() => { done(); setPage('models') }}>All models</button>
      </div>}
    </div>
  )
}
