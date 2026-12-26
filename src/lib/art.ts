import { rng } from './rng'

/** Placeholder pictures for the demo engine: drawn in code, the same every time for a seed. */
type Ctx = CanvasRenderingContext2D
type Pal = { sky: string[]; sun: string; far: string; near: string; glow: string }

const PALS: Record<string, Pal> = {
  sunset: { sky: ['#3b1d4a', '#a93a63', '#f08a6c', '#ffd9a0'], sun: '#fff1cf', far: '#b8587a', near: '#25101f', glow: '#ffb27a' },
  dawn: { sky: ['#8fb4d9', '#d9c4dc', '#f7cfd6', '#fdeee0'], sun: '#ffffff', far: '#a9a5c9', near: '#3b2f52', glow: '#ffe3dc' },
  night: { sky: ['#0b0a1f', '#1d1b45', '#4a2a63', '#8b3f74'], sun: '#f5ecff', far: '#4a3a74', near: '#0b0714', glow: '#b06aa8' },
  wine: { sky: ['#fbe6ea', '#f3bccb', '#d5688c', '#8c1b40'], sun: '#fff', far: '#c04a72', near: '#43071d', glow: '#ffd4df' },
  green: { sky: ['#bfe0dc', '#e4efd2', '#f8efcf', '#fff7e4'], sun: '#fffbe8', far: '#86b3a2', near: '#173a33', glow: '#fff1b8' },
}

function mix(a: string, b: string, t: number) {
  const n = (h: string) => { const s = h.length === 4 ? h.replace(/[0-9a-f]/gi, c => c + c) : h; return [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)) }
  const x = n(a), y = n(b)
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`
}

function sky(c: Ctx, w: number, h: number, p: Pal) {
  const g = c.createLinearGradient(0, 0, 0, h * 0.75)
  p.sky.forEach((s, i) => g.addColorStop(i / (p.sky.length - 1), s))
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
}
function sun(c: Ctx, w: number, h: number, p: Pal, x: number, y: number, r: number) {
  const g = c.createRadialGradient(x * w, y * h, 0, x * w, y * h, h * 0.7)
  g.addColorStop(0, p.glow); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.globalAlpha = 0.75; c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalAlpha = 1
  c.fillStyle = p.sun; c.beginPath(); c.arc(x * w, y * h, r * h, 0, 7); c.fill()
}
function ridge(r: () => number, rough: number, peaks: number) {
  const waves = Array.from({ length: 7 }, (_, i) => ({ f: peaks * 1.9 ** i, a: rough ** i, p: r() * 9 }))
  return (x: number) => waves.reduce((s, k) => s + (1 - Math.abs(Math.sin(x * k.f + k.p)) * 2) * k.a, 0) / 2
}

function mountains(c: Ctx, w: number, h: number, r: () => number, p: Pal) {
  sky(c, w, h, p)
  const sx = 0.25 + r() * 0.5
  sun(c, w, h, p, sx, 0.34, 0.055)
  const lake = h * 0.74
  for (let i = 0; i < 5; i++) {
    const f = ridge(r, 0.48, 2 + i), base = h * (0.46 + i * 0.066), amp = h * (0.15 - i * 0.018)
    const col = mix(p.far, p.near, (i / 4) ** 1.3)
    const g = c.createLinearGradient(0, base - amp, 0, base + h * 0.2)
    g.addColorStop(0, col); g.addColorStop(1, mix(p.far, p.sky[2], 0.35 - i * 0.07))
    c.fillStyle = g; c.beginPath(); c.moveTo(0, lake)
    for (let x = 0; x <= w; x += 2) c.lineTo(x, Math.min(lake, base - f(x / w) * amp))
    c.lineTo(w, lake); c.fill()
  }
  c.save(); c.translate(0, lake * 2); c.scale(1, -1); c.globalAlpha = 0.5
  c.drawImage(c.canvas, 0, lake - (h - lake), w, h - lake, 0, lake - (h - lake), w, h - lake); c.restore()
  const g = c.createLinearGradient(0, lake, 0, h)
  g.addColorStop(0, mix(p.sky[2], p.sky[3], 0.4)); g.addColorStop(1, p.near)
  c.globalAlpha = 0.55; c.fillStyle = g; c.fillRect(0, lake, w, h); c.globalAlpha = 1
  c.fillStyle = p.sun
  for (let i = 0; i < 46; i++) {
    const t = r(), y = lake + t * (h - lake), len = w * (0.012 + t * 0.07) * r()
    c.globalAlpha = 0.45 * r(); c.fillRect(sx * w + (r() - 0.5) * w * (0.05 + t * 0.22) - len / 2, y, len, Math.max(1, h * 0.0022))
  }
  c.globalAlpha = 1
}

function silk(c: Ctx, w: number, h: number, r: () => number, p: Pal) {
  sky(c, w, h, p)
  for (let i = 0; i < 9; i++) {
    const t = i / 8, a = r() * 6, b = r() * 6, k = 2 + r() * 2.4, top = h * (0.08 + t * 0.82)
    const y = (x: number) => top + Math.sin(x * k + a) * h * 0.17 + Math.sin(x * k * 2.1 + b) * h * 0.055 - x * h * 0.16
    const g = c.createLinearGradient(0, top - h * 0.2, w * 0.7, top + h * 0.5)
    const col = i % 3 === 0 ? p.sky[0] : i % 3 === 1 ? p.far : p.sky[3]
    g.addColorStop(0, mix(col, p.sun, 0.3)); g.addColorStop(0.4, col); g.addColorStop(1, p.near)
    c.fillStyle = g; c.shadowColor = 'rgba(40,0,15,.45)'; c.shadowBlur = h * 0.06; c.shadowOffsetY = -h * 0.012
    c.beginPath(); c.moveTo(-9, h + 9)
    for (let x = 0; x <= 1.01; x += 0.01) c.lineTo(x * w, y(x))
    c.lineTo(w + 9, h + 9); c.fill()
  }
  c.shadowColor = 'transparent'
}

function city(c: Ctx, w: number, h: number, r: () => number, p: Pal) {
  sky(c, w, h, p); sun(c, w, h, p, 0.3 + r() * 0.4, 0.4, 0.09)
  for (let i = 0; i < 4; i++) {
    const col = mix(p.far, p.near, i / 3)
    let x = -10
    while (x < w) {
      const bw = w * (0.03 + r() * 0.05), bh = h * (0.16 + r() * (0.42 - i * 0.05)), y = h * (0.82 + i * 0.06) - bh
      c.fillStyle = col; c.fillRect(x, y, bw + 1, h)
      if (r() > 0.7) c.fillRect(x + bw / 2, y - h * 0.07, Math.max(1, w * 0.002), h * 0.07)
      if (i > 0) {
        c.fillStyle = p.glow
        const s = w * 0.0045
        for (let a = x + s * 2; a < x + bw - s * 2; a += s * 2.4) for (let b = y + s * 2; b < h; b += s * 3.2) if (r() > 0.62) { c.globalAlpha = 0.25 + r() * 0.6; c.fillRect(a, b, s, s * 1.4) }
        c.globalAlpha = 1
      }
      x += bw + (r() > 0.8 ? w * 0.01 : 0)
    }
  }
}

export function drawArt(canvas: HTMLCanvasElement, w: number, h: number, seed: number, prompt: string) {
  canvas.width = w; canvas.height = h
  const c = canvas.getContext('2d')
  if (!c) return
  const r = rng(seed), has = (re: RegExp) => re.test(prompt.toLowerCase())
  const pal = has(/night|dark|star|moon|neon/) ? 'night' : has(/sunset|golden|evening|warm|food|biryani/) ? 'sunset' : has(/wine|silk|saree|fabric|wave|red|pink/) ? 'wine'
    : has(/forest|green|garden|nature|spring/) ? 'green' : has(/morning|dawn|cherry|lake|snow/) ? 'dawn' : ['sunset', 'dawn', 'night', 'wine', 'green'][Math.floor(r() * 5)]
  const scene = has(/city|building|street|skyline|tower|game/) ? city : has(/mountain|lake|hill|sunset|beach|forest|travel|valley/) ? mountains
    : has(/silk|fabric|saree|wave|abstract|logo|pattern/) ? silk : [mountains, silk, city][Math.floor(r() * 3)]
  scene(c, w, h, r, PALS[pal])
}

/** Bar heights (0 to 1) for a waveform thumbnail. */
export function peaks(seed: number, n: number) {
  const r = rng(seed), a = r() * 6, b = r() * 6
  return Array.from({ length: n }, (_, i) => {
    const x = i / n
    return Math.min(1, 0.12 + Math.abs(Math.sin(x * 9 + a) * Math.sin(x * 23 + b)) * 0.6 + r() * 0.3)
  })
}
