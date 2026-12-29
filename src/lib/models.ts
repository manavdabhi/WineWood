import type { Kind } from './types'

export interface Model {
  id: string
  name: string
  kind: Kind | 'llm'
  workflow: string
  memory: number | null
  photos: boolean
  /** What kind of model it is, in words. */
  label?: string
  /** Why it cannot run yet. */
  why?: string
  /** The most pixels it draws itself. Anything larger is enlarged afterwards. */
  pixels?: number
}

export interface Catalog {
  models: Model[]
  device: { gpu: string | null; ram: number | null; vram: number | null }
  errors: string[]
  services?: Record<string, boolean>
  offline?: boolean
  /** Missing from an API older than this. */
  version?: number
}

/** Made in the cloud, not by ComfyUI. */
export const isCloud = (id: string) => id.startsWith('cloud:')

export function modelName(id: string) {
  if (id.startsWith('cloud:')) return 'FreeLLMAPI · ' + (id.slice(6) || 'Auto')
  if (id === 'hidream-o1') return 'HiDream-O1'
  if (id === 'ace-step' || id.startsWith('hf:')) return 'ACE-Step'
  return id.replace(/^(comfy|unet|workflow):/, '') || 'Choose model'
}

export function warning(m: Model, device: Catalog['device']) {
  const { ram, vram } = device
  if (!m.memory) return 'WineWood does not know how much memory this model needs. If it is large for your graphics card, it may run slowly.'
  if (!ram || !vram) return 'WineWood could not verify available hardware for this model.'
  if (vram + 0.25 < m.memory || ram < m.memory + 3)
    return 'This model may exceed your graphics or system memory. It may run slowly or fail to load.'
  return ''
}

export function details(m: Model) {
  if (m.workflow === 'unsupported') return m.why ?? 'WineWood cannot run this one yet'
  return (m.label ?? m.workflow) + (m.memory ? ' · estimated ' + m.memory + ' GB VRAM' : ' · memory unknown')
}

export const LANGUAGES = [
  'English', 'Hindi', 'Punjabi', 'Bengali', 'Tamil', 'Telugu', 'Urdu', 'Sanskrit', 'Nepali', 'Chinese', 'Arabic', 'Azerbaijani',
  'Bulgarian', 'Cantonese', 'Catalan', 'Croatian', 'Czech', 'Danish', 'Dutch', 'Filipino', 'Finnish', 'French', 'German', 'Greek',
  'Haitian Creole', 'Hebrew', 'Hungarian', 'Icelandic', 'Indonesian', 'Italian', 'Japanese', 'Korean', 'Latin', 'Lithuanian', 'Malay',
  'Norwegian', 'Persian', 'Polish', 'Portuguese', 'Romanian', 'Russian', 'Serbian', 'Slovak', 'Spanish', 'Swahili', 'Swedish', 'Thai',
  'Turkish', 'Ukrainian', 'Vietnamese',
]

