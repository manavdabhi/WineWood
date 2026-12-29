import { useState } from 'react'
import { details, warning } from '../lib/models'
import { looksLikeKey } from '../lib/setup'
import { useApp } from '../store'

const groups = [['llm', 'Ollama · Prompt refinement'], ['image', 'ComfyUI · Images'], ['music', 'ComfyUI · Music']] as const

export function Models() {
  const { setNotice, catalog, scanning, spec, model, pick, cloudImage, llm, ollama, setPage } = useApp()
  const [imageId, setImageId] = useState(model.image.startsWith('cloud:') ? model.image.slice(6) : '')
  return <div className="inner">
    <div className="title"><div><h1>Models</h1><p>{scanning ? 'Checking hardware and installed models…' : spec}</p></div></div>
    {catalog.errors.map(e => <p role="status" key={e}>{e}</p>)}
    <section className="card block">
      <h2>FreeLLMAPI · Cloud</h2>
      <div className="line"><span>Prompt refinement</span><button className="pill" onClick={() => setPage('settings')}>Choose in Settings</button></div>
      <div className="line"><label htmlFor="imageId">Image model name (optional)</label>
        <input id="imageId" value={imageId} placeholder="Auto" onChange={e => setImageId(e.target.value)} />
        <button className="pill" onClick={() => { if (looksLikeKey(imageId)) { setImageId(''); setNotice('That is a key, not a model name. Keys go in Settings, under Setup.') } else cloudImage(imageId) }}>{model.image === 'cloud:' + imageId.trim() ? 'Selected' : 'Use cloud'}</button></div>
      <p>Leave it empty and FreeLLMAPI picks a model for you. Your prompt and photos go to the cloud. Keys do not go here, add them in Settings.</p>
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
