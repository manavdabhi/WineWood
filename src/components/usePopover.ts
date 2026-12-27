import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { usePresence } from './usePresence'

const GAP = 9

/** A small menu that opens on the roomier side, animates both ways, and closes on an outside click or Escape. */
export function usePopover() {
  const [open, setOpen] = useState(false)
  const [place, setPlace] = useState<{ side: 'up' | 'down'; style: CSSProperties }>({ side: 'up', style: {} })
  const ref = useRef<HTMLDivElement>(null)
  const { shown, leaving } = usePresence(open)
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    // The menu hangs off its positioned parent, which on narrow windows is the whole button bar.
    const pop = ref.current.querySelector<HTMLElement>('.menu'), host = pop?.offsetParent ?? ref.current
    const me = host.getBoundingClientRect(), room = (ref.current.closest('.page') ?? document.documentElement).getBoundingClientRect()
    const above = me.top - room.top - GAP - 4, below = room.bottom - me.bottom - GAP - 10
    const side = above >= below ? 'up' : 'down'
    setPlace({ side, style: { maxHeight: Math.min(400, Math.max(150, side === 'up' ? above : below)), right: Math.min(0, Math.round(me.right - (pop?.offsetWidth ?? 0) - room.left - 10)) } })
  }, [open])
  useEffect(() => {
    if (!open) return
    const down = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); ref.current?.querySelector('button')?.focus() } }
    addEventListener('pointerdown', down); addEventListener('keydown', key)
    return () => { removeEventListener('pointerdown', down); removeEventListener('keydown', key) }
  }, [open])
  return { open, setOpen, ref, shown, menu: { className: `pop menu ${place.side}${leaving ? ' leaving' : ''}`, style: place.style, inert: leaving } }
}
