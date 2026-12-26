import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Switch } from '../components/SettingsPanel'
import { useApp } from '../store'

export function SettingsPage() {
  const { theme, set, llm, provider, oneAtATime, settings, setSettings } = useApp()
  const [key, setKey] = useState('')
  return (
    <div className="inner narrow">
      <div className="title"><div><h1>Settings</h1></div></div>
      <section className="card block"><h2>Appearance</h2>
        <div className="line"><span>Theme</span><div className="seg" role="group" aria-label="Theme"><button className={theme === 'light' ? 'on' : ''} onClick={() => set({ theme: 'light' })}>Light</button><button className={theme === 'dark' ? 'on' : ''} onClick={() => set({ theme: 'dark' })}>Dark</button></div></div></section>
      <section className="card block"><h2>Prompt refiner</h2>
        <div className="line"><span>Where it runs</span><div className="seg" role="group" aria-label="Where the prompt refiner runs"><button className={llm === 'local' ? 'on' : ''} onClick={() => set({ llm: 'local' })}>This computer</button><button className={llm === 'api' ? 'on' : ''} onClick={() => set({ llm: 'api' })}>API key</button></div></div>
        {llm === 'local' ? <p>Qwen 3.5 9B refines your prompts here. Nothing you write leaves this computer.</p> : <>
          <div className="line"><label htmlFor="provider">Provider</label><span className="select"><select id="provider" value={provider} onChange={e => set({ provider: e.target.value })}>{['Claude', 'GPT', 'Gemini', 'Other'].map(p => <option key={p}>{p}</option>)}</select><ChevronDown size={14} /></span></div>
          <div className="line"><label htmlFor="apikey">API key</label><input id="apikey" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} placeholder="Paste your key" /></div>
          <p>Your prompt, and any document text added to it, is sent to {provider === 'Other' ? 'the provider' : provider}. Keys are not saved or used in this version yet.</p></>}
        <Switch label="Refine my prompt and let me check it first" on={settings.refine} onChange={v => setSettings({ refine: v })} /></section>
      <section className="card block"><h2>Memory</h2>
        <Switch label="Load one model at a time" on={oneAtATime} onChange={v => set({ oneAtATime: v })} />
        <p>Lets WineWood run on smaller graphics cards. Each swap takes a short wait.</p></section>
    </div>
  )
}
