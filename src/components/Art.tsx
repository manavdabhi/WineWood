import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { drawArt, peaks } from '../lib/art'
import type { Creation } from '../lib/types'

export function Art({ c, w, h }: { c: Creation; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (!c.mediaUrl && ref.current) drawArt(ref.current, w, h, c.seed, c.prompt) }, [c.mediaUrl, c.seed, c.prompt, w, h])
  if (c.mediaUrl) return <img src={c.mediaUrl} alt={c.prompt} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
  return <canvas ref={ref} role="img" aria-label={c.prompt} />
}
/** The size a picture really has once it is loaded, whatever was asked for. Put `onLoadCapture` on the element around it. */
export function useTrueSize(c: Creation) {
  const [real, setReal] = useState<{ id: string; w: number; h: number }>()
  const [w, h] = real?.id === c.id ? [real.w, real.h] : c.settings.resolution.split(' × ').map(Number)
  return { w, h, onLoadCapture: ({ target: t }: SyntheticEvent) => { if (t instanceof HTMLImageElement && t.naturalWidth) setReal({ id: c.id, w: t.naturalWidth, h: t.naturalHeight }) } }
}
export function Wave({ seed, bars = 56 }: { seed: number; bars?: number }) {
  return <div className="wave" aria-hidden="true">{peaks(seed, bars).map((p, i) => <i key={i} style={{ height: `${p * 100}%` }} />)}</div>
}
