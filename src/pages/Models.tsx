import { useState } from 'react'
import { details, warning } from '../lib/models'
import { useApp } from '../store'

const groups = [['llm', 'Ollama · Prompt refinement'], ['image', 'ComfyUI · Images'], ['music', 'ComfyUI · Music']] as const

export function Models() {
  const { catalog, scanning, spec, reload, model, pick, cloudImage, llm, localModel, setPage } = useApp()
  const [imageId, setImageId] = useState(model.image.startsWith('cloud:') ? model.image.slice(6) : '')
  return <div className="inner">
    <div className="title"><div><h1>Models</h1><p>{scanning ? 'Checking hardware and installed models…' : spec}</p></div>
      <button className="pill" onClick={reload} disabled={scanning}>Refresh</button></div>
    {catalog.errors.map(e => <p role="status" key={e}>{e}</p>)}
    <section className="card block">
      <h2>FreeLLMAPI · Cloud</h2>
      <div className="line"><span>Prompt refinement</span><button className="pill" onClick={() => setPage('settings')}>Choose in Settings</button></div>
      <div className="line"><label htmlFor="imageId">Image model ID</label>
        <input id="imageId" value={imageId} placeholder="Auto" onChange={e => setImageId(e.target.value)} />
        <button className="pill" onClick={() => cloudImage(imageId)}>{model.image === 'cloud:' + imageId.trim() ? 'Selected' : 'Use cloud'}</button></div>
      <p>Use an ID from the gateway’s Image tab or leave blank for automatic routing. The approved prompt and attached photos go to the cloud.</p>
    </section>
    {groups.map(([k, title]) => {
      const rows = catalog.models.filter(m => m.kind === k)
      return <section key={k} className="mgroup"><h2>{title}</h2>
        {!rows.length && !scanning && <p>No models found. Start the service and refresh.</p>}
        <ul className="grid models">{rows.map(m => {
          const selected = k === 'llm' ? llm === 'local' && localModel === m.id : model[k] === m.id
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
