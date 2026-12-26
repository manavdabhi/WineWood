import { useEffect, useRef } from 'react'
import { drawArt, peaks } from '../lib/art'
import type { Creation } from '../lib/types'

export function Art({ c, w, h }: { c: Creation; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => { if (!c.mediaUrl && ref.current) drawArt(ref.current, w, h, c.seed, c.prompt) }, [c.mediaUrl, c.seed, c.prompt, w, h])
  if (c.mediaUrl) return <img src={c.mediaUrl} alt={c.prompt} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
  return <canvas ref={ref} role="img" aria-label={c.prompt} />
}
export function Wave({ seed, bars = 56 }: { seed: number; bars?: number }) {
  return <div className="wave" aria-hidden="true">{peaks(seed, bars).map((p, i) => <i key={i} style={{ height: `${p * 100}%` }} />)}</div>
}
