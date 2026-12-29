import { ChevronDown, Download } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { Format } from '../lib/keep'
import type { Creation } from '../lib/types'
import { useApp } from '../store'
import { usePopover } from './usePopover'

const FORMATS: Record<Creation['kind'], [Format, string][]> = {
  image: [['png', 'Best quality, larger file'], ['jpg', 'Smaller file, opens everywhere'], ['webp', 'Smallest file, good for websites']],
  music: [['mp3', 'Smaller file, plays everywhere'], ['wav', 'Full quality, for editing'], ['flac', 'Full quality, smaller than WAV']],
}
const WIDTH = 268

/** Save to gallery, which first asks for the format. */
export function Save({ c, look = 'pill' }: { c: Creation; look?: 'pill' | 'primary' | 'icon' }) {
  const { saveFile } = useApp()
  const { open, setOpen, ref, shown, menu } = usePopover()
  const list = useRef<HTMLDivElement>(null), [style, setStyle] = useState<CSSProperties>({}), [up, setUp] = useState(true)
  // Drawn above everything, because the cards it opens from cut off whatever leaves them.
  useLayoutEffect(() => {
    if (!shown || !list.current || !ref.current) return
    const at = ref.current.querySelector('button')!.getBoundingClientRect(), tall = list.current.offsetHeight || 210, above = at.top > tall + 20
    list.current.showPopover?.()
    setUp(above)
    setStyle({ left: Math.max(10, Math.min(innerWidth - WIDTH - 10, at.right - WIDTH)), ...(above ? { bottom: innerHeight - at.top + 9 } : { top: at.bottom + 9 }) })
  }, [shown, ref])
  useEffect(() => {
    if (!open) return
    const shut = () => setOpen(false)
    addEventListener('resize', shut); addEventListener('scroll', shut, true)
    return () => { removeEventListener('resize', shut); removeEventListener('scroll', shut, true) }
  }, [open, setOpen])
  if (!c.mediaUrl) return null
  return (
    <div className="save" ref={ref}>
      <button className={look} title="Save to gallery" aria-label="Save to gallery" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Download size={look === 'icon' ? 16 : 15} />{look !== 'icon' && <>Save to gallery<ChevronDown size={14} className="turn" /></>}</button>
      {shown && <div ref={list} popover="manual" className={`pop menu save-menu ${up ? 'up' : 'down'}${menu.inert ? ' leaving' : ''}`} style={{ ...style, width: WIDTH }} inert={menu.inert} role="dialog" aria-label="Choose a format">
        <h3>Save as</h3>
        {FORMATS[c.kind].map(([f, note]) => <button key={f} className="row" onClick={() => { setOpen(false); void saveFile(c, f) }}><b className="ext">{f.toUpperCase()}</b><span><small>{note}</small></span></button>)}
      </div>}
    </div>
  )
}
