import type { Kind, PhotoMode, Settings } from './types'

export interface Model {
  id: string
  kind: Kind | 'llm'
  name: string
  maker: string
  blurb: string
  license: string
  /** Graphics memory in GB: the least it runs on, and what it is comfortable with. */
  min: number
  good: number
  facts: string[]
}

export const MODELS: Model[] = [
  { id: 'z-image-turbo', kind: 'image', name: 'Z-Image-Turbo', maker: 'Alibaba Tongyi Lab', blurb: 'Fast, with clear text inside images', license: 'Apache 2.0', min: 12, good: 16, facts: ['6B', '8 steps', 'Text to image'] },
  { id: 'hidream-o1', kind: 'image', name: 'HiDream-O1-Image', maker: 'HiDream.ai', blurb: 'Edits, merges and follows your photos', license: 'MIT', min: 10, good: 20, facts: ['8B', '28 or 50 steps', 'Text and photos'] },
  { id: 'ace-step', kind: 'music', name: 'ACE-Step 1.5', maker: 'ACE Studio and StepFun', blurb: 'Sings in 50 languages, up to 10 minutes', license: 'MIT', min: 4, good: 8, facts: ['50 languages', 'Up to 10 min', 'Voice, music or both'] },
  { id: 'diffrhythm', kind: 'music', name: 'DiffRhythm', maker: 'ASLP Lab', blurb: 'Full songs in English and Chinese', license: 'Apache 2.0', min: 8, good: 8, facts: ['English, Chinese', 'Up to 4 min 45 s', 'Voice, music or both'] },
  { id: 'diffrhythm-2', kind: 'music', name: 'DiffRhythm 2', maker: 'ASLP Lab', blurb: 'Newer version, voice and music together', license: 'Apache 2.0', min: 0, good: 0, facts: ['English, Chinese', 'Voice + music only'] },
  { id: 'qwen-9b', kind: 'llm', name: 'Qwen 3.5 9B', maker: 'Alibaba Qwen', blurb: 'Refines your prompts on this computer', license: 'Apache 2.0', min: 6, good: 8, facts: ['About 6 GB', 'Reads photos', 'Tool use'] },
]
export const modelById = (id: string) => MODELS.find(m => m.id === id)!

/** The 50 lyric languages in ACE-Step 1.5's own list, most useful first. */
export const LANGUAGES = [
  'English', 'Hindi', 'Punjabi', 'Bengali', 'Tamil', 'Telugu', 'Urdu', 'Sanskrit', 'Nepali', 'Chinese', 'Arabic', 'Azerbaijani',
  'Bulgarian', 'Cantonese', 'Catalan', 'Croatian', 'Czech', 'Danish', 'Dutch', 'Filipino', 'Finnish', 'French', 'German', 'Greek',
  'Haitian Creole', 'Hebrew', 'Hungarian', 'Icelandic', 'Indonesian', 'Italian', 'Japanese', 'Korean', 'Latin', 'Lithuanian', 'Malay',
  'Norwegian', 'Persian', 'Polish', 'Portuguese', 'Romanian', 'Russian', 'Serbian', 'Slovak', 'Spanish', 'Swahili', 'Swedish', 'Thai',
  'Turkish', 'Ukrainian', 'Vietnamese',
]

/** Why a model cannot do this job, or null when it can. */
export function blocked(m: Model, s: Settings, photoMode?: PhotoMode): string | null {
  if (m.id === 'z-image-turbo' && photoMode) return 'Cannot use photos'
  if (m.id.startsWith('diffrhythm')) {
    if (s.sound !== 'music' && !['English', 'Chinese'].includes(s.language)) return `Cannot sing in ${s.language}`
    if (m.id === 'diffrhythm-2' && s.sound !== 'both') return 'Voice and music together only'
    if (m.id === 'diffrhythm' && s.length > 285) return 'Songs up to 4 min 45 s'
  }
  return null
}

export type Fit = 'good' | 'tight' | 'large' | 'unknown'
export function fit(m: Model, vram: number | null): Fit {
  if (vram == null || !m.good) return 'unknown'
  // Cards report slightly less than their label, e.g. 7.996 for 8 GB.
  const have = vram + 0.3
  return have >= m.good ? 'good' : have >= m.min ? 'tight' : 'large'
}
export const FIT_LABEL: Record<Fit, string> = { good: 'Recommended', tight: 'Will run, slower', large: 'Too large', unknown: 'Not checked' }
