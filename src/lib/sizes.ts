import type { Settings } from './types'

/** Width to height: square, then wide, then tall. */
export const RATIOS: [string, string][] = [
  ['1:1', '1:1 square'], ['5:4', '5:4 wide'], ['4:3', '4:3 wide'], ['3:2', '3:2 wide'], ['16:9', '16:9 wide'], ['21:9', '21:9 wide'],
  ['4:5', '4:5 tall'], ['3:4', '3:4 tall'], ['2:3', '2:3 tall'], ['9:16', '9:16 tall'], ['9:21', '9:21 tall'],
]
/** The short side in pixels, as with screens and videos. */
export const SIZES: Record<Settings['size'], number> = { '480p': 480, '720p': 720, '1080p': 1080, '2K': 1440, '4K': 2160 }

const share = (ratio: string) => { const [a, b] = ratio.split(':').map(Number); return a / b }

function pixels(ratio: string, size: Settings['size']) {
  const short = SIZES[size], r = share(ratio), long = (x: number) => Math.round((short * x) / 2) * 2
  return r >= 1 ? `${long(r)} × ${short}` : `${short} × ${long(1 / r)}`
}

/** Keeps the pixel size in step with ratio and quality, and reads both from settings saved before they existed. */
export function sized(s: Omit<Settings, 'ratio' | 'size'> & Partial<Settings> & { quality?: string }): Settings {
  const { quality: _, ...rest } = s
  const near = <T,>(list: T[], off: (x: T) => number) => list.reduce((a, b) => (off(b) < off(a) ? b : a))
  const [w, h] = s.resolution.split(' × ').map(Number), all = RATIOS.map(([r]) => r)
  const ratio = s.ratio && all.includes(s.ratio) ? s.ratio : near(all, r => Math.abs(Math.log((share(r) * h) / w)))
  const size = s.size && s.size in SIZES ? s.size : near(Object.keys(SIZES) as Settings['size'][], k => Math.abs(SIZES[k] - Math.min(w, h)))
  return { ...rest, ratio, size, resolution: pixels(ratio, size) }
}
