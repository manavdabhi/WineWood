import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AGENTS } from './lib/agents'
import { hardware } from './lib/desktop'
import { engine } from './lib/engine'
import { MODELS, blocked, fit, modelById } from './lib/models'
import { newSeed } from './lib/rng'
import type { Attachment, Creation, Kind, PhotoMode, Refined, Request, Settings, Theme } from './lib/types'

export type Page = 'home' | 'library' | 'recent' | 'agents' | 'models' | 'settings' | 'about'

export type Job =
  | { stage: 'refining'; req: Request }
  | { stage: 'check'; req: Request; refined: Refined; attempt: number }
  | { stage: 'making'; req: Request; done: number; label: string }
  | { stage: 'done'; creation: Creation }
  | { stage: 'failed'; req: Request; message: string }

interface Prefs {
  theme: Theme
  kind: Kind
  agent: Record<Kind, string>
  model: Record<Kind, string>
  settings: Settings
  llm: 'local' | 'api'
  provider: string
  vram: number | null
  oneAtATime: boolean
}

const DEFAULTS: Prefs = {
  theme: 'light', kind: 'image',
  agent: { image: 'travel', music: 'romantic' },
  model: { image: 'z-image-turbo', music: 'ace-step' },
  settings: { resolution: '1024 × 1024', quality: 'High', sound: 'both', language: 'English', length: 180, rag: true, refine: true, enhance: false },
  llm: 'local', provider: 'Claude', vram: null, oneAtATime: true,
}

const base = DEFAULTS.settings
const hours = (n: number) => Date.now() - n * 3600e3
const samples = (): Creation[] => [
  { id: 's1', kind: 'image', prompt: 'Morning mist over a mountain lake', refined: 'Morning mist over a mountain lake, wide view with the landmark clearly recognizable, golden hour light, small figures for scale.', agentId: 'travel', modelId: 'z-image-turbo', settings: base, seed: 21, at: hours(1), saved: true },
  { id: 's2', kind: 'music', prompt: 'A slow song for a rainy evening', refined: 'A slow song for a rainy evening. Style: mellow, dusty drums and warm electric piano, soft tape hiss, 74 BPM, English vocals.', lyrics: '[verse]\nMorning finds the window, light on the floor\nI keep a little song behind the door\n\n[chorus]\nStay a while, let the evening slow\nEvery road I know leads home', agentId: 'lofi', modelId: 'ace-step', settings: base, seed: 8, at: hours(5), saved: true },
  { id: 's3', kind: 'image', prompt: 'Wine colored silk for a saree border', refined: 'Wine colored silk for a saree border, seamless pattern repeat, visible silk weave, natural drape and fit.', agentId: 'textile', modelId: 'z-image-turbo', settings: base, seed: 5, at: hours(26), saved: false },
  { id: 's4', kind: 'image', prompt: 'Neon city street at night', refined: 'Neon city street at night, original design with a strong silhouette, painterly key-art style, dramatic rim light.', agentId: 'gaming', modelId: 'hidream-o1', settings: base, seed: 14, at: hours(50), saved: false },
]

function load<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback } catch { return fallback }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* storage is full or blocked: keep working without it */ }
}
function loadPrefs(): Prefs {
  const p = load<Partial<Prefs>>('ww.prefs', {})
  return { ...DEFAULTS, ...p, agent: { ...DEFAULTS.agent, ...p.agent }, model: { ...DEFAULTS.model, ...p.model }, settings: { ...DEFAULTS.settings, ...p.settings } }
}

function useStore() {
  const [prefs, setPrefs] = useState(loadPrefs)
  const [page, setPage] = useState<Page>('home')
  const [prompt, setPrompt] = useState<string>(() => load('ww.draft', ''))
  const [files, setFiles] = useState<Attachment[]>([])
  const [mode, setMode] = useState<PhotoMode>('edit')
  const [job, setJob] = useState<Job | null>(null)
  const [creations, setCreations] = useState<Creation[]>(() => load('ww.creations', null) ?? samples())
  const [notice, setNotice] = useState('')
  const [gpu, setGpu] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)

  const set = useCallback((p: Partial<Prefs>) => setPrefs(o => ({ ...o, ...p })), [])
  const setSettings = useCallback((s: Partial<Settings>) => setPrefs(o => ({ ...o, settings: { ...o.settings, ...s } })), [])

  useEffect(() => { save('ww.prefs', prefs); document.documentElement.dataset.ww = prefs.theme }, [prefs])
  useEffect(() => save('ww.creations', creations), [creations])
  useEffect(() => save('ww.draft', prompt), [prompt])
  useEffect(() => {
    hardware().then(h => { if (h?.vram_gb) { setGpu(h.gpu); setPrefs(o => ({ ...o, vram: h.vram_gb })) } }).catch(() => {})
  }, [])
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(t)
  }, [notice])

  const { kind, settings } = prefs
  const photos = kind === 'image' ? files.filter(f => f.type === 'photo') : []
  const photoMode: PhotoMode | undefined = photos.length === 0 ? undefined : photos.length === 1 ? 'edit' : mode === 'edit' ? 'merge' : mode

  const why = useCallback((id: string) => blocked(modelById(id), settings, photoMode), [settings, photoMode])

  // Never leave a model selected that cannot do the job: move to the first one that can, and say so.
  useEffect(() => {
    const reason = why(prefs.model[kind])
    if (!reason) return
    const next = MODELS.find(m => m.kind === kind && !why(m.id))
    if (!next) return
    setNotice(`Switched to ${next.name}. ${modelById(prefs.model[kind]).name}: ${reason.charAt(0).toLowerCase() + reason.slice(1)}.`)
    setPrefs(o => ({ ...o, model: { ...o.model, [kind]: next.id } }))
  }, [kind, prefs.model, why])

  const start = () => { abort.current?.abort(); const c = new AbortController(); abort.current = c; return c.signal }
  const cancel = useCallback(() => { abort.current?.abort(); setJob(null) }, [])
  const failed = (req: Request, signal: AbortSignal) => (e: unknown) => {
    if (!signal.aborted) setJob({ stage: 'failed', req, message: e instanceof Error ? e.message : String(e) })
  }

  const make = async (req: Request, refined: string, lyrics?: string, seed = newSeed()) => {
    const signal = start()
    setPage('home')
    try {
      await engine.generate(req, refined, (done, label) => { if (!signal.aborted) setJob({ stage: 'making', req, done, label }) }, signal)
      if (signal.aborted) return
      const creation: Creation = { id: `c${Date.now()}`, kind: req.kind, prompt: req.prompt, refined, lyrics, agentId: req.agentId, modelId: req.modelId, settings: req.settings, seed, at: Date.now(), saved: false }
      setCreations(c => [creation, ...c])
      setJob({ stage: 'done', creation })
    } catch (e) { failed(req, signal)(e) }
  }
  const refine = async (req: Request, attempt: number) => {
    const signal = start()
    setJob({ stage: 'refining', req })
    try {
      const refined = await engine.refine(req, attempt, signal)
      if (!signal.aborted) setJob({ stage: 'check', req, refined, attempt })
    } catch (e) { failed(req, signal)(e) }
  }
  const submit = () => {
    if (!prompt.trim()) return
    const req: Request = { kind, prompt, agentId: prefs.agent[kind], modelId: prefs.model[kind], settings, photoMode, attachments: files }
    if (settings.refine) void refine(req, 0)
    else void make(req, prompt.trim(), kind === 'music' && settings.sound !== 'music' ? prompt.trim() : undefined)
  }

  return {
    ...prefs, set, setSettings, page, setPage, prompt, setPrompt, files, setFiles, setMode, photoMode, job, creations, notice, setNotice, gpu,
    why, submit, refine, make, cancel,
    fitOf: (id: string) => fit(modelById(id), prefs.vram),
    pickAgent: (id: string) => {
      const a = AGENTS.find(x => x.id === id)!
      setPrefs(o => ({ ...o, kind: a.kind, agent: { ...o.agent, [a.kind]: id } }))
    },
    pickModel: (k: Kind, id: string) => setPrefs(o => ({ ...o, kind: k, model: { ...o.model, [k]: id } })),
    again: (c: Creation, seed?: number) => make({ kind: c.kind, prompt: c.prompt, agentId: c.agentId, modelId: c.modelId, settings: c.settings, attachments: [] }, c.refined, c.lyrics, seed),
    /** Puts an earlier creation back into the prompt box to change it. */
    reuse: (c: Creation) => {
      cancel(); setPrompt(c.prompt); setFiles([]); setPage('home')
      setPrefs(o => ({ ...o, kind: c.kind, settings: c.settings, agent: { ...o.agent, [c.kind]: c.agentId }, model: { ...o.model, [c.kind]: c.modelId } }))
    },
    open: (c: Creation) => { abort.current?.abort(); setJob({ stage: 'done', creation: c }); setPage('home') },
    toggleSaved: (id: string) => setCreations(cs => cs.map(c => (c.id === id ? { ...c, saved: !c.saved } : c))),
    remove: (id: string) => {
      setCreations(cs => cs.filter(c => c.id !== id))
      setJob(j => (j?.stage === 'done' && j.creation.id === id ? null : j))
    },
  }
}

type Store = ReturnType<typeof useStore>
const Ctx = createContext<Store | null>(null)
export function StoreProvider({ children }: { children: ReactNode }) {
  return <Ctx value={useStore()}>{children}</Ctx>
}
export const useApp = () => useContext(Ctx)!
export const useCreation = (id: string) => { const { creations } = useApp(); return useMemo(() => creations.find(c => c.id === id), [creations, id]) }
