import { useState } from 'react'
import { details, warning } from '../lib/models'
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
  return <div className="line"><label htmlFor={id}>{kind === 'image' ? 'Image' : 'Music'} model name (optional)</label>
    <input id={id} value={name} placeholder="Auto" onChange={e => setName(e.target.value)} />
    <button className="pill" onClick={use}>{now === 'cloud:' + name.trim() ? 'Selected' : 'Use cloud'}</button></div>
}

export function Models() {
  const { catalog, scanning, recheck, spec, model, pick, llm, ollama, setMenu } = useApp()
  return <div className="inner">
    <div className="title"><div><h1>Models</h1><p>{scanning ? 'Checking hardware and installed models…' : spec}</p></div><button className="pill" onClick={recheck}>Refresh</button></div>
    {catalog.errors.map(e => <p role="status" key={e}>{e}</p>)}
    <section className="card block">
      <h2>FreeLLMAPI · Cloud</h2>
      <div className="line"><span>Prompt refinement</span><button className="pill" onClick={() => setMenu('refiner')}>Choose</button></div>
      <CloudName kind="image" />
      <CloudName kind="music" />
      <p>Leave a name empty and it stays on Auto. For images, FreeLLMAPI picks the model. For music, WineWood looks for a music model in FreeLLMAPI. Your prompt and photos go to the cloud.</p>
      <p>Keys do not go here, add them in Settings.</p>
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
