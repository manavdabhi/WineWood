import { Cloud, Cpu } from 'lucide-react'
import { Switch } from '../components/SettingsPanel'
import { Glide } from '../components/Glide'
import { ModelSelect } from '../components/ModelSelect'
import { ServiceCard } from '../components/Setup'
import { warning } from '../lib/models'
import { services } from '../lib/setup'
import { useApp } from '../store'

export function SettingsPage() {
  const { theme, setTheme, set, motion, llm, provider, catalog, ollama, pick, scanning, known, missing, cloudModels, spec, settings, setSettings } = useApp()
  const all = services(known), need = missing.map(m => m.id)
  const vram = catalog.device.vram
  const local = catalog.models.filter(m => m.kind === 'llm').map(m => {
    const [name, tag] = m.name.split(':')
    return { id: m.id, name, tag, note: warning(m, catalog.device) ? 'May run slowly here' : 'Runs well on this computer', memory: m.memory && vram ? { needs: m.memory, has: vram } : undefined }
  })
  return (
    <div className="inner narrow">
      <div className="title"><div><h1>Settings</h1></div></div>
      <section className="card block setup"><h2>Setup</h2>
        <p>{scanning ? 'Checking what is already here…' : missing.length && missing.every(m => !('steps' in m)) ? 'Everything you need is here. You only have to choose your models, beside the prompt on Home.' : missing.length ? 'Something is still missing for what you chose on Home. Open steps show what to do, and tick themselves off.' : 'Everything you chose on Home is ready. The others are only needed if you want to use them.'}</p>
        <ul>{[all.api, all.gateway, all.hf, all.ollama, all.comfy].map(s => <ServiceCard key={s.id} s={s} open={!scanning && need[0] === s.id} needed={need.includes(s.id)} />)}</ul></section>
      <section className="card block"><h2>Appearance</h2>
        <div className="line"><span>Theme</span><Glide className="seg" role="group" aria-label="Theme"><button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>Dark</button></Glide></div>
        <Switch label="Moving background" on={motion} onChange={v => set({ motion: v })} /></section>
      <section className="card block"><h2>Prompt refiner</h2>
        <div className="line"><span>Where it runs</span><Glide className="seg" role="group" aria-label="Where the prompt refiner runs"><button className={llm === 'local' ? 'on' : ''} onClick={() => set({ llm: 'local' })}>This computer</button><button className={llm === 'api' ? 'on' : ''} onClick={() => set({ llm: 'api' })}>FreeLLMAPI</button></Glide></div>
        {llm === 'local' ? <>
          <div className="line"><span>Ollama model</span></div>
          <ModelSelect label="Ollama model" prompt="Select Ollama Model" icon={<Cpu size={20} />} options={local} value={ollama} disabled={scanning && !local.length} empty={scanning ? 'Looking for models…' : 'Start Ollama and your models appear here'}
            onPick={id => { const m = catalog.models.find(x => x.kind === 'llm' && x.id === id); if (m) pick(m) }} />
          <p>{scanning ? 'Checking hardware…' : spec}</p>
        </> : <>
          <div className="line"><span>Cloud model</span></div>
          <ModelSelect label="Cloud model" icon={<Cloud size={20} />} value={provider} empty="No cloud models found" onPick={id => set({ provider: id })}
            options={[{ id: '', name: 'Auto', note: 'Uses the first one available' }, ...cloudModels.map(p => ({ id: p, name: p }))]} />
          <p>Your prompt and any document text you include go to this model through FreeLLMAPI.</p></>}
        <Switch label="Refine my prompt and let me check it first" on={settings.refine} onChange={v => setSettings({ refine: v })} /></section>
      <section className="card block"><h2>Memory</h2>
        <p>Local models run one at a time. WineWood unloads the refiner before generation.</p></section>
    </div>
  )
}
