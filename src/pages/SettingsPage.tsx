import { ChevronDown } from 'lucide-react'
import { listModels } from '../lib/engine'
import { useEffect, useState } from 'react'
import { Switch } from '../components/SettingsPanel'
import { Glide } from '../components/Glide'
import { useApp } from '../store'

export function SettingsPage() {
  const { theme, setTheme, set, llm, provider, settings, setSettings } = useApp()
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
  return (
    <div className="inner narrow">
      <div className="title"><div><h1>Settings</h1></div></div>
      <section className="card block"><h2>Appearance</h2>
        <div className="line"><span>Theme</span><Glide className="seg" role="group" aria-label="Theme"><button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')}>Dark</button></Glide></div></section>
      <section className="card block"><h2>Prompt refiner</h2>
        <div className="line"><span>Where it runs</span><Glide className="seg" role="group" aria-label="Where the prompt refiner runs"><button className={llm === 'local' ? 'on' : ''} onClick={() => set({ llm: 'local' })}>This computer</button><button className={llm === 'api' ? 'on' : ''} onClick={() => set({ llm: 'api' })}>Cloud API</button></Glide></div>
        {llm === 'local' ? <p>Ollama refines your prompts here. Nothing you write leaves this computer.</p> : <>
          <div className="line"><label htmlFor="provider">Model</label><span className="select"><select id="provider" value={provider} onChange={e => set({ provider: e.target.value })}><option value="">Auto (first available)</option>{models.map(p => <option key={p}>{p}</option>)}</select><ChevronDown size={14} /></span></div>
          {error && <p role="alert">{error}</p>}
          <p>WineWood sends your prompt and enabled document text to the selected gateway model. Configure credentials on the backend.</p></>}
        <Switch label="Refine my prompt and let me check it first" on={settings.refine} onChange={v => setSettings({ refine: v })} /></section>
      <section className="card block"><h2>Memory</h2>
        <p>Local models run one at a time. WineWood unloads the refiner before generation.</p></section>
    </div>
  )
}
