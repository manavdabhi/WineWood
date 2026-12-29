import { Cloud, Cpu, RefreshCw } from 'lucide-react'
import { listModels } from '../lib/engine'
import { useEffect, useState } from 'react'
import { Switch } from '../components/SettingsPanel'
import { Glide } from '../components/Glide'
import { ModelSelect } from '../components/ModelSelect'
import { warning } from '../lib/models'
import { useApp } from '../store'

export function SettingsPage() {
  const { theme, setTheme, set, motion, llm, provider, catalog, localModel, pick, reload, scanning, spec, settings, setSettings } = useApp()
  const [models, setModels] = useState<string[]>([])
  const [error, setError] = useState('')
  useEffect(() => {
    if (llm !== 'api') return
    const controller = new AbortController()
    setError('')
    listModels(controller.signal).then(data => setModels(data.models)).catch(e => {
      if (!controller.signal.aborted) setError(e.message)
    })
    return () => controller.abort()
  }, [llm])
  const vram = catalog.device.vram
  const local = catalog.models.filter(m => m.kind === 'llm').map(m => {
    const [name, tag] = m.name.split(':')
    return { id: m.id, name, tag, note: warning(m, catalog.device) ? 'May run slowly here' : 'Runs well on this computer', memory: m.memory && vram ? { needs: m.memory, has: vram } : undefined }
  })
  return (
    <div className="inner narrow">
      <div className="title"><div><h1>Settings</h1></div></div>
      <section className="card block"><h2>Appearance</h2>
        <div className="line"><span>Theme</span><Glide className="seg" role="group" aria-label="Theme"><button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>Dark</button></Glide></div>
        <Switch label="Moving background" on={motion} onChange={v => set({ motion: v })} /></section>
      <section className="card block"><h2>Prompt refiner</h2>
        <div className="line"><span>Where it runs</span><Glide className="seg" role="group" aria-label="Where the prompt refiner runs"><button className={llm === 'local' ? 'on' : ''} onClick={() => set({ llm: 'local' })}>This computer</button><button className={llm === 'api' ? 'on' : ''} onClick={() => set({ llm: 'api' })}>FreeLLMAPI</button></Glide></div>
        {llm === 'local' ? <>
          <div className="line"><span>Ollama model</span><button className={scanning ? 'icon spinning' : 'icon'} aria-label="Look for models again" title="Look for models again" onClick={reload} disabled={scanning}><RefreshCw size={16} /></button></div>
          <ModelSelect label="Ollama model" icon={<Cpu size={20} />} options={local} value={localModel} disabled={scanning && !local.length} empty={scanning ? 'Looking for models…' : 'No models found. Start Ollama, then look again'}
            onPick={id => { const m = catalog.models.find(x => x.kind === 'llm' && x.id === id); if (m) pick(m) }} />
          <p>{scanning ? 'Checking hardware…' : spec}</p>
        </> : <>
          <div className="line"><span>Cloud model</span></div>
          <ModelSelect label="Cloud model" icon={<Cloud size={20} />} value={provider} empty="No cloud models found" onPick={id => set({ provider: id })}
            options={[{ id: '', name: 'Auto', note: 'Uses the first one available' }, ...models.map(p => ({ id: p, name: p }))]} />
          {error && <p role="alert">{error}</p>}
          <p>WineWood sends your prompt and enabled document text to the selected gateway model. Configure credentials on the backend.</p></>}
        <Switch label="Refine my prompt and let me check it first" on={settings.refine} onChange={v => setSettings({ refine: v })} /></section>
      <section className="card block"><h2>Memory</h2>
        <p>Local models run one at a time. WineWood unloads the refiner before generation.</p></section>
    </div>
  )
}
