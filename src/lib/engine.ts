import { agentById } from './agents'
import type { Refined, Request } from './types'

/**
 * The one place the interface talks to AI.
 *
 * `demoEngine` is a stand-in: it returns prepared text and lets the UI draw sample art and audio.
 * To connect real models, write another object with this shape and export it as `engine`.
 */
export interface Engine {
  demo: boolean
  status: { title: string; detail: string }
  /** `attempt` counts up each time the user asks for another version. */
  refine(req: Request, attempt: number, signal: AbortSignal): Promise<Refined>
  generate(req: Request, refined: string, onProgress: (done: number, label: string) => void, signal: AbortSignal): Promise<void>
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((ok, no) => {
    if (signal.aborted) return no(signal.reason)
    const t = setTimeout(ok, ms)
    signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason) }, { once: true })
  })

const LYRICS: Record<string, string[]> = {
  English: ['[verse]\nMorning finds the window, light on the floor\nI keep a little song behind the door\n\n[chorus]\nStay a while, let the evening slow\nEvery road I know leads home',
    '[verse]\nWe drew a map on the back of my hand\nEvery small town, every grain of sand\n\n[chorus]\nSing it once and the sky comes near\nSing it twice and you are here'],
  Hindi: ['[verse]\nखिड़की पे सुबह की रोशनी आई\nदिल ने पुरानी धुन गुनगुनाई\n\n[chorus]\nरुक जा ज़रा, ये शाम ठहर जाए\nहर एक रास्ता घर को ही जाए'],
}

export function lyricsFor(language: string, attempt: number) {
  const set = LYRICS[language]
  return set ? set[attempt % set.length] : `[verse]\n(The LLM writes the ${language} lyrics here.)\n\n[chorus]\n(The LLM writes the ${language} chorus here.)`
}

export const demoEngine: Engine = {
  demo: true,
  status: { title: 'Demo mode', detail: 'Sample results' },

  async refine(req, attempt, signal) {
    await wait(900, signal)
    const a = agentById(req.agentId)
    // Each attempt leaves out a different phrase, so "Try again" visibly changes the text.
    const adds = a.adds.filter((_, i) => i !== (a.adds.length - 1 + attempt) % a.adds.length || attempt === 0)
    const words = req.prompt.trim().replace(/[.\s]+$/, '')
    const parts = [{ text: words.charAt(0).toUpperCase() + words.slice(1), added: false }]
    if (req.kind === 'image') {
      parts.push({ text: `, ${adds.join(', ')}.`, added: true })
      if (req.photoMode) parts.push({ text: req.photoMode === 'merge' ? ' Combine both photos into one natural scene.' : req.photoMode === 'reference' ? ' Follow the look and scene of the reference photo.' : ' Change only what is described and keep the rest of the photo.', added: true })
      return { parts }
    }
    const { sound, language } = req.settings
    const tail = sound === 'music' ? 'instrumental, no vocals' : sound === 'voice' ? `${language} vocal only, no instruments` : `${language} vocals`
    parts.push({ text: `. Style: ${adds.join(', ')}, ${a.bpm} BPM, ${tail}.`, added: true })
    return { parts, lyrics: sound === 'music' ? undefined : lyricsFor(language, attempt) }
  },

  async generate(req, _refined, onProgress, signal) {
    const steps = req.kind === 'image' ? 8 : 12
    onProgress(0, 'Loading the model')
    await wait(500, signal)
    for (let i = 1; i <= steps; i++) {
      onProgress(i / steps, req.kind === 'image' ? `Step ${i} of ${steps}` : 'Making the audio')
      await wait(170, signal)
    }
  },
}

export const engine: Engine = demoEngine
