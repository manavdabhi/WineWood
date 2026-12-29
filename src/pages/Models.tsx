import { useState } from 'react'
import { details, HF_MUSIC, warning } from '../lib/models'
import { looksLikeKey } from '../lib/setup'
import type { Kind } from '../lib/types'
import { useApp } from '../store'

const groups = [['llm', 'Ollama · Prompt refinement'], ['image', 'ComfyUI · Images'], ['music', 'ComfyUI · Music']] as const

/** The name of a FreeLLMAPI model, and the button that chooses it. */
function CloudName({ kind }: { kind: Kind }) {
  const { model, useModel, setNotice } = useApp(), now = model[kind]
  const [name, setName] = useState(now.startsWith('cloud:') ? now.slice(6) : ''), id = kind + 'Id'
  const use = () => {
    if (looksLikeKey(name)) { setName(''); setNotice('That is a key, not a model name. Keys go in Settings, under Setup.') }
    else useModel(kind, 'cloud:' + name.trim())
  }
  return <div className="line"><label htmlFor={id}>{kind === 'image' ? 'Image model name (optional)' : 'Music model name'}</label>
    <input id={id} value={name} placeholder={kind === 'image' ? 'Auto' : 'Name in FreeLLMAPI'} onChange={e => setName(e.target.value)} />
    <button className="pill" disabled={kind === 'music' && !name.trim()} onClick={use}>{now === 'cloud:' + name.trim() ? 'Selected' : 'Use cloud'}</button></div>
}

export function Models() {
  const { catalog, scanning, spec, model, pick, useModel, llm, ollama, setPage } = useApp()
  return <div className="inner">
    <div className="title"><div><h1>Models</h1><p>{scanning ? 'Checking hardware and installed models…' : spec}</p></div></div>
    {catalog.errors.map(e => <p role="status" key={e}>{e}</p>)}
    <section className="card block">
      <h2>FreeLLMAPI · Cloud</h2>
      <div className="line"><span>Prompt refinement</span><button className="pill" onClick={() => setPage('settings')}>Choose in Settings</button></div>
      <CloudName kind="image" /><p>Leave it empty and FreeLLMAPI picks an image model for you. Your prompt and photos go to the cloud.</p>
      <CloudName kind="music" /><p>FreeLLMAPI has no automatic choice for music. If one of its audio models makes music, type its name exactly as FreeLLMAPI shows it. A speech model would only read your prompt aloud.</p>
      <p>Keys do not go here, add them in Settings.</p>
    </section>
    <section className="card block">
      <h2>Hugging Face · Cloud music</h2>
      <div className="line"><span>ACE-Step 1.5, songs in many languages</span><button className="pill" onClick={() => useModel('music', HF_MUSIC)}>{model.music === HF_MUSIC ? 'Selected' : 'Use'}</button></div>
      <p>{catalog.hf ? 'Connected. Your prompt and lyrics go to the free page of its makers on Hugging Face, which gives you some time every day.' : 'Free every day with your own Hugging Face key.'}</p>
      {!catalog.hf && <button className="pill" onClick={() => setPage('settings')}>Add the key in Settings</button>}
    </section>
    {groups.map(([k, title]) => {
      const rows = catalog.models.filter(m => m.kind === k)
      return <section key={k} className="mgroup"><h2>{title}</h2>
        {!rows.length && !scanning && <p>No models yet. Start the service and they appear here on their own.</p>}
        <ul className="grid models">{rows.map(m => {
          const selected = k === 'llm' ? llm === 'local' && ollama === m.id : model[k] === m.id
          const caution = warning(m, catalog.device)
          return <li key={m.id} className={selected ? 'card model on' : 'card model'}>
            <b style={{ overflowWrap: 'anywhere' }}>{m.name}</b><p>{details(m)}</p>
            <div className="end"><small>{caution ? 'Check requirements' : 'Estimated fit'}</small>
              <button className="pill" disabled={scanning || m.workflow === 'unsupported'} onClick={() => pick(m)}>{selected ? 'Selected' : 'Use'}</button>
            </div></li>
        })}</ul></section>
    })}
  </div>
}
