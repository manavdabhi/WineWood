import { Pause, Play } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { agentById } from '../lib/agents'
import { RATE, synth } from '../lib/synth'
import type { Creation } from '../lib/types'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const BARS = 90

export function Player({ c }: { c: Creation }) {
  if (c.mediaUrl) return <Song src={c.mediaUrl} />
  return <SamplePlayer c={c} />
}

function Song({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false), [pos, setPos] = useState(0), [total, setTotal] = useState(0), [bad, setBad] = useState(false)
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => { setPos(audio.current?.currentTime ?? 0); id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing])
  const toggle = () => { const a = audio.current!; if (a.paused) a.play().catch(() => setBad(true)); else a.pause() }
  return (
    <div className={playing ? 'song on' : 'song'}>
      <audio ref={audio} src={src} preload="metadata" onLoadedMetadata={e => setTotal(e.currentTarget.duration)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPos(0)} onError={() => setBad(true)} />
      <button className="playbtn" aria-label={playing ? 'Pause' : 'Play'} disabled={bad} onClick={toggle}>{playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</button>
      {bad ? <span>This song could not be opened</span> : <>
        <input type="range" aria-label="Position" aria-valuetext={`${clock(pos)} of ${clock(total)}`} min={0} max={total || 1} step={0.1} value={pos} style={{ '--at': `${total ? (pos / total) * 100 : 0}%` } as CSSProperties}
          onChange={e => { audio.current!.currentTime = +e.target.value; setPos(+e.target.value) }} />
        <time>{clock(pos)} / {clock(total)}</time></>}
    </div>
  )
}

function SamplePlayer({ c }: { c: Creation }) {
  const a = agentById(c.agentId)
  const data = useMemo(() => synth(c.seed, a.bpm ?? 90, !!a.minor, c.settings.sound), [c.seed, a, c.settings.sound])
  const total = data.length / RATE
  const bars = useMemo(() => {
    const n = Math.floor(data.length / BARS)
    const v = Array.from({ length: BARS }, (_, b) => { let m = 0; for (let i = b * n; i < (b + 1) * n; i += 7) m = Math.max(m, Math.abs(data[i])); return m })
    const top = Math.max(...v)
    return v.map(x => Math.max(0.05, x / top))
  }, [data])
  const ctx = useRef<AudioContext | null>(null), src = useRef<AudioBufferSourceNode | null>(null), from = useRef(0)
  const [playing, setPlaying] = useState(false)
  const [pos, setPos] = useState(0)

  const stop = () => { if (src.current) { src.current.onended = null; src.current.stop(); src.current = null } setPlaying(false) }
  const play = (at: number) => {
    stop()
    const ac = (ctx.current ??= new AudioContext())
    void ac.resume()
    const buf = ac.createBuffer(1, data.length, RATE)
    buf.copyToChannel(data, 0)
    const s = ac.createBufferSource()
    s.buffer = buf; s.connect(ac.destination); s.start(0, at)
    s.onended = () => { src.current = null; setPlaying(false); setPos(0) }
    src.current = s; from.current = ac.currentTime - at
    setPos(at); setPlaying(true)
  }
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => { setPos(Math.min(total, ctx.current!.currentTime - from.current)); id = requestAnimationFrame(tick) }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, total])
  useEffect(() => () => { src.current?.stop(); void ctx.current?.close(); src.current = null; ctx.current = null }, [])

  const seek = (t: number) => { const at = Math.max(0, Math.min(total - 0.05, t)); if (playing) play(at); else setPos(at) }
  return (
    <div className="player">
      <button className="playbtn" aria-label={playing ? 'Pause' : 'Play'} onClick={() => (playing ? stop() : play(pos))}>{playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}</button>
      <div className="track" role="slider" tabIndex={0} aria-label="Position" aria-valuemin={0} aria-valuemax={Math.round(total)} aria-valuenow={Math.round(pos)} aria-valuetext={clock(pos)}
        onPointerDown={e => { const r = e.currentTarget.getBoundingClientRect(); seek(((e.clientX - r.left) / r.width) * total) }}
        onKeyDown={e => { if (e.key === 'ArrowRight') seek(pos + 2); if (e.key === 'ArrowLeft') seek(pos - 2) }}>
        {bars.map((b, i) => <i key={i} className={i / BARS < pos / total ? 'past' : ''} style={{ height: `${b * 100}%` }} />)}
      </div>
      <time>{clock(pos)} / {clock(total)}</time>
    </div>
  )
}
