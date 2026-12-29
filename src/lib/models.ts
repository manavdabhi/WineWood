import type { Kind } from './types'

export interface Model {
  id: string
  name: string
  kind: Kind | 'llm'
  workflow: string
  memory: number | null
  photos: boolean
  /** The most pixels it draws itself. Anything larger is enlarged afterwards. */
  pixels?: number
}

export interface Catalog {
  models: Model[]
  device: { gpu: string | null; ram: number | null; vram: number | null }
  errors: string[]
  /** Missing from an API older than this. */
  version?: number
  /** A Hugging Face key is saved. */
  hf?: boolean
}

/** The free music model on Hugging Face. */
export const HF_MUSIC = 'hf:ace-step'
/** Made in the cloud, not by ComfyUI. */
export const isCloud = (id: string) => /^(cloud|hf):/.test(id)

export function modelName(id: string) {
  if (id === HF_MUSIC) return 'Hugging Face · ACE-Step'
  if (id.startsWith('cloud:')) return 'FreeLLMAPI · ' + (id.slice(6) || 'Auto')
  if (id === 'hidream-o1') return 'HiDream-O1'
  if (id === 'ace-step') return 'ACE-Step'
  return id.replace(/^(comfy|workflow):/, '') || 'Choose model'
}

export function warning(m: Model, device: Catalog['device']) {
  const { ram, vram } = device
  if (!m.memory) return 'Memory needs are unknown. Only use a checkpoint compatible with the indicated workflow.'
  if (!ram || !vram) return 'WineWood could not verify available hardware for this model.'
  if (vram + 0.25 < m.memory || ram < m.memory + 3)
    return 'This model may exceed your graphics or system memory. It may run slowly or fail to load.'
  return ''
}

export function details(m: Model) {
  if (m.workflow === 'unsupported') return 'Requires a separate ComfyUI workflow'
  if (m.workflow === 'sd') return 'Standard SD / SDXL workflow · verify compatibility'
  return m.workflow + (m.memory ? ' · estimated ' + m.memory + ' GB VRAM' : ' · memory unknown')
}

export const LANGUAGES = [
  'English', 'Hindi', 'Punjabi', 'Bengali', 'Tamil', 'Telugu', 'Urdu', 'Sanskrit', 'Nepali', 'Chinese', 'Arabic', 'Azerbaijani',
  'Bulgarian', 'Cantonese', 'Catalan', 'Croatian', 'Czech', 'Danish', 'Dutch', 'Filipino', 'Finnish', 'French', 'German', 'Greek',
  'Haitian Creole', 'Hebrew', 'Hungarian', 'Icelandic', 'Indonesian', 'Italian', 'Japanese', 'Korean', 'Latin', 'Lithuanian', 'Malay',
  'Norwegian', 'Persian', 'Polish', 'Portuguese', 'Romanian', 'Russian', 'Serbian', 'Slovak', 'Spanish', 'Swahili', 'Swedish', 'Thai',
  'Turkish', 'Ukrainian', 'Vietnamese',
]

