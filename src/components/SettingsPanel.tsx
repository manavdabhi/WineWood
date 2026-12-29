import { ChevronDown, Settings as Gear, Zap } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { HF_MUSIC, LANGUAGES } from '../lib/models'
import { RATIOS, SIZES } from '../lib/sizes'
import type { Settings, Sound } from '../lib/types'
import { useApp } from '../store'
import { Glide } from './Glide'

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return <button className="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}><span>{label}</span><i /></button>
}
function Pick<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const id = useId()
  return (
    <div className="field"><label htmlFor={id}>{label}</label>
      <span className="select"><select id={id} value={value} onChange={e => onChange(options[e.target.selectedIndex][0])}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select><ChevronDown size={14} /></span>
    </div>
  )
}
const same = (list: string[]) => list.map(x => [x, x] as [string, string])
const SOUNDS: [Sound, string][] = [['both', 'Both'], ['music', 'Music'], ['voice', 'Voice']]
/** Cloud image models mostly draw about one megapixel. */
const CLOUD = 1024 * 1024
const LENGTHS: [number, string][] = [[30, '30 seconds'], [60, '1 minute'], [120, '2 minutes'], [180, '3 minutes'], [240, '4 minutes'], [360, '6 minutes'], [600, '10 minutes']]

export function SettingsPanel({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { kind, settings: s, setSettings, llm, model, link, catalog } = useApp()
  const chosen = catalog.models.find(m => m.id === model.image), cloud = model.image.startsWith('cloud:')
  const [w, h] = s.resolution.split(' × ').map(Number), most = cloud ? CLOUD : chosen?.pixels, enlarged = !!most && w * h > most * 1.15
  const row = (k: keyof Settings & ('rag' | 'refine' | 'enhance'), label: string): ReactNode => <Switch label={label} on={s[k]} onChange={v => setSettings({ [k]: v })} />
  return (
    <aside className={open ? 'card panel' : 'card panel shut'} aria-label="Generation settings">
      <button className="head" aria-expanded={open} onClick={onToggle}>
        <Gear size={18} /><b>Generation Settings</b>
        {kind === 'image' && <small className="dims" title={enlarged ? 'The model draws it smaller, then WineWood enlarges it to this size.' : 'The size of the finished image'}>{s.resolution}{enlarged && ', enlarged'}</small>}
        <span className="power"><Zap size={15} fill="currentColor" strokeWidth={0} /><small>Powered by</small>{model[kind] === HF_MUSIC ? 'Hugging Face music' : model[kind].startsWith('cloud:') ? `FreeLLMAPI ${kind === 'image' ? 'images' : 'music'}` : llm === 'api' && s.refine ? 'FreeLLMAPI + ComfyUI' : 'Local models'}<i className={`dot ${link}`} /></span>
        <ChevronDown size={17} className="chev" />
      </button>
      <div className="fold" inert={!open}><div>
        <div className="knobs" key={kind}>
          {kind === 'image' ? <>
            <Pick label="Ratio" value={s.ratio} options={RATIOS} onChange={ratio => setSettings({ ratio })} />
            <Pick label="Quality" value={s.size} options={(Object.keys(SIZES) as Settings['size'][]).map(x => [x, x])} onChange={size => setSettings({ size })} />
          </> : <>
            <Glide className="seg" role="group" aria-label="Sound: voice and music, music only, or voice only">
                {SOUNDS.map(([v, t]) => <button key={v} className={s.sound === v ? 'on' : ''} aria-pressed={s.sound === v} title={{ both: 'Voice and music', music: 'Music only', voice: 'Voice only' }[v]} onClick={() => setSettings({ sound: v })}>{t}</button>)}
              </Glide>
            {s.sound !== 'music' && <Pick label="Language" value={s.language} options={same(LANGUAGES)} onChange={v => setSettings({ language: v })} />}
            <Pick label="Length" value={s.length} options={LENGTHS} onChange={v => setSettings({ length: v })} />
          </>}
          <i className="split" />
          {row('rag', 'Include document text')}{row('refine', 'Refine Prompt')}{kind === 'image' && chosen?.workflow === 'hidream' && row('enhance', 'Smooth image seams')}
        </div>
      </div></div>
    </aside>
  )
}
