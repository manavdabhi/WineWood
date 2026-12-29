import { Check, ChevronDown, Search } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { usePopover } from './usePopover'

export interface Option {
  id: string
  name: string
  /** Small chip after the name, such as a version. */
  tag?: string
  note?: string
  /** Memory the model needs next to what the computer has, in GB. */
  memory?: { needs: number; has: number }
}

const Meter = ({ needs, has }: { needs: number; has: number }) => (
  <span className={needs > has + 0.25 ? 'meter over' : 'meter'} title={`Needs about ${needs} GB of ${has} GB`}><i><u style={{ width: `${Math.min(100, (needs / has) * 100)}%` }} /></i><small>{needs} / {Math.round(has)} GB</small></span>
)
const Face = ({ icon, o }: { icon: ReactNode; o: Option }) => <>
  <span className="face">{icon}</span>
  <span className="who"><b>{o.name}{o.tag && <em>{o.tag}</em>}</b>{o.note && <small>{o.note}</small>}</span>
  {o.memory && <Meter {...o.memory} />}
</>

/** A roomy model chooser: a card that opens into a list of cards. */
export function ModelSelect({ label, prompt = 'Choose a model', icon, options, value, onPick, disabled, empty }: {
  label: string; prompt?: string; icon: ReactNode; options: Option[]; value: string; onPick: (id: string) => void; disabled?: boolean; empty: string
}) {
  const { open, setOpen, ref, shown, menu } = usePopover()
  const [find, setFind] = useState(''), trigger = useRef<HTMLButtonElement>(null)
  const now = options.find(o => o.id === value)
  const many = options.length > 8, list = many ? options.filter(o => `${o.name} ${o.tag ?? ''}`.toLowerCase().includes(find.trim().toLowerCase())) : options
  useEffect(() => {
    if (!open) return
    setFind('')
    ref.current?.querySelector<HTMLElement>(many ? 'input' : '.option.on, .option')?.focus({ preventScroll: true })
    ref.current?.querySelector('.option.on')?.scrollIntoView({ block: 'nearest' })
  }, [open, many, ref])
  const keys = (e: KeyboardEvent) => {
    if (!open) { if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !disabled) { e.preventDefault(); setOpen(true) } return }
    const all = [...ref.current!.querySelectorAll<HTMLElement>('.option')], at = all.indexOf(document.activeElement as HTMLElement)
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: all.length - 1 }[e.key]
    if (e.key === 'Tab') setOpen(false)
    if (to == null || (e.target instanceof HTMLInputElement && (e.key === 'Home' || e.key === 'End'))) return
    e.preventDefault(); all[(to + all.length) % all.length]?.focus()
  }
  return (
    <div className={open ? 'chooser open' : 'chooser'} ref={ref} onKeyDown={keys}>
      <button ref={trigger} className="chosen" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${now ? [now.name, now.tag].filter(Boolean).join(' ') : 'none chosen'}`} onClick={() => setOpen(!open)}>
        <Face icon={icon} o={now ?? { id: '', name: value || prompt, note: value ? 'Not found right now' : options.length ? `${options.length} to choose from` : empty }} />
        <ChevronDown size={18} className="turn" />
      </button>
      {shown && (
        <div {...menu} className={`${menu.className} chooser-menu`}>
          {many && <label className="find"><Search size={15} /><input value={find} placeholder="Find a model" aria-label="Find a model" onChange={e => setFind(e.target.value)} /></label>}
          <div role="listbox" aria-label={label}>
            {list.map(o => (
              <button key={o.id} role="option" aria-selected={o.id === value} className={o.id === value ? 'option on' : 'option'} onClick={() => { onPick(o.id); setOpen(false); trigger.current?.focus() }}>
                <Face icon={icon} o={o} /><Check size={17} className="tick" strokeWidth={2.6} />
              </button>
            ))}
          </div>
          {!list.length && <p>{options.length ? 'No match' : empty}</p>}
        </div>
      )}
    </div>
  )
}
