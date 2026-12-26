import { ChevronDown } from 'lucide-react'
import { FIT_LABEL, MODELS } from '../lib/models'
import { useApp } from '../store'

const SIZES = [4, 6, 8, 12, 16, 24, 32]
const GROUPS = [['image', 'Image models'], ['music', 'Music models'], ['llm', 'Prompt refiner']] as const

export function Models() {
  const { vram, set, gpu, fitOf, model, pickModel, why, setPage } = useApp()
  const known = vram == null ? '' : String(SIZES.find(s => Math.abs(s - vram) < 0.6) ?? 'found')
  return (
    <div className="inner">
      <div className="title"><div><h1>Models</h1><p>{gpu ? `Found ${gpu} with ${vram!.toFixed(0)} GB.` : 'Tell WineWood your graphics memory to see what fits.'}</p></div>
        <div className="field"><label htmlFor="vram">Graphics memory</label><span className="select"><select id="vram" value={known} onChange={e => set({ vram: e.target.value ? Number(e.target.value) : null })}>
          <option value="">Not sure</option>{known === 'found' && <option value="found">{vram!.toFixed(1)} GB</option>}{SIZES.map(s => <option key={s} value={s}>{s} GB</option>)}</select><ChevronDown size={14} /></span></div></div>
      {GROUPS.map(([k, name]) => (
        <section key={k} className="mgroup"><h2>{name}</h2><ul className="grid models">
          {MODELS.filter(m => m.kind === k).map(m => {
            const f = fitOf(m.id), on = m.kind !== 'llm' && model[m.kind] === m.id, no = m.kind === 'llm' ? null : why(m.id)
            return (
              <li key={m.id} className={on ? 'card model on' : 'card model'}>
                <div className="top"><b>{m.name}</b>{f !== 'unknown' && <i className={`fit ${f}`}>{FIT_LABEL[f]}</i>}</div>
                <small>{m.maker}, {m.license}</small><p>{m.blurb}</p>
                <div className="facts">{m.facts.map(x => <span key={x}>{x}</span>)}</div>
                <div className="end"><small>{m.good ? m.min === m.good ? `${m.min} GB at least` : `${m.min} GB at least, ${m.good} GB recommended` : 'Memory needs not published'}</small>
                  {m.kind !== 'llm' && <button className="pill" disabled={on || !!no} title={no ?? undefined} onClick={() => { pickModel(m.kind as 'image' | 'music', m.id); setPage('home') }}>{on ? 'Selected' : 'Use'}</button>}</div>
              </li>
            )
          })}
        </ul></section>
      ))}
    </div>
  )
}
