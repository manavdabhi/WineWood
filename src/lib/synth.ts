import { rng } from './rng'
import type { Sound } from './types'

/** A short placeholder tune for the demo engine, so the player can be tried with real audio. */
export const RATE = 22050
export function synth(seed: number, bpm: number, minor: boolean, sound: Sound): Float32Array<ArrayBuffer> {
  const r = rng(seed), beat = 60 / bpm, bars = 8, total = bars * 4 * beat
  const out = new Float32Array(Math.ceil((total + 1.2) * RATE))
  const root = 48 + Math.floor(r() * 7), scale = minor ? [0, 3, 5, 7, 10, 12, 15] : [0, 2, 4, 7, 9, 12, 14]
  const chords = minor ? [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]] : [[0, 4, 7], [-3, 0, 4], [5, 9, 12], [7, 11, 14]]
  const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)
  const note = (at: number, dur: number, n: number, gain: number, harm: number[], attack: number, decay: number, vib = 0) => {
    const s = Math.floor(at * RATE), len = Math.min(Math.floor((dur + 0.35) * RATE), out.length - s), w = 2 * Math.PI * hz(n)
    for (let i = 0; i < len; i++) {
      const t = i / RATE, env = Math.min(1, t / attack) * Math.exp(-t * decay) * (t > dur ? Math.max(0, 1 - (t - dur) / 0.35) : 1)
      const ph = w * t + (vib ? Math.sin(t * 34) * vib * Math.min(1, t * 3) : 0)
      let v = 0
      for (let k = 0; k < harm.length; k++) v += Math.sin(ph * (k + 1)) * harm[k]
      out[s + i] += v * env * gain
    }
  }
  const hit = (at: number, kind: 'kick' | 'snare' | 'hat') => {
    const s = Math.floor(at * RATE), len = Math.min(Math.floor((kind === 'hat' ? 0.05 : 0.22) * RATE), out.length - s)
    let last = 0
    for (let i = 0; i < len; i++) {
      const t = i / RATE, n = r() * 2 - 1, high = n - last
      last = n
      out[s + i] += kind === 'kick' ? Math.sin(2 * Math.PI * (48 * t + 9 * (1 - Math.exp(-t * 28)))) * Math.exp(-t * 14) * 0.55
        : kind === 'snare' ? (n * 0.7 + Math.sin(t * 1200) * 0.3) * Math.exp(-t * 22) * 0.24 : high * Math.exp(-t * 80) * 0.09
    }
  }
  let step = 2
  const motif = Array.from({ length: 8 }, () => ({ d: Math.floor(r() * 3) - 1, on: r() > 0.22 }))
  for (let b = 0; b < bars; b++) {
    const at = b * 4 * beat, ch = chords[b % 4]
    if (sound !== 'voice') {
      ch.forEach(n => note(at, 3.8 * beat, root + 12 + n, 0.055, [1, 0.4, 0.2], 0.05, 0.35))
      for (let k = 0; k < 8; k++) note(at + k * beat / 2, 0.4 * beat, root + 24 + ch[[0, 1, 2, 1][k % 4]], 0.05, [1, 0.5, 0.25, 0.12], 0.004, 5)
      for (let k = 0; k < 4; k++) {
        note(at + k * beat, 0.8 * beat, root - 12 + ch[0], 0.16, [1, 0.35], 0.008, 2)
        hit(at + k * beat, k % 2 ? 'snare' : 'kick'); hit(at + (k + 0.5) * beat, 'hat')
      }
    }
    if (sound !== 'music') motif.forEach((m, k) => {
      step = Math.max(0, Math.min(scale.length - 1, step + m.d))
      if (m.on) note(at + k * beat / 2, 0.46 * beat, root + 12 + scale[step], 0.15, [1, 0.55, 0.32, 0.1, 0.12], 0.03, 0.9, 0.22)
    })
  }
  let max = 0
  for (const v of out) max = Math.max(max, Math.abs(v))
  for (let i = 0; i < out.length; i++) out[i] *= 0.85 / max
  return out
}
