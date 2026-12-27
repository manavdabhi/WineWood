export type Kind = 'image' | 'music'
export type Sound = 'both' | 'music' | 'voice'
export type PhotoMode = 'edit' | 'merge' | 'reference'
export type Theme = 'light' | 'dark'

export interface Settings {
  resolution: string
  quality: 'Draft' | 'Standard' | 'High'
  sound: Sound
  language: string
  length: number
  rag: boolean
  refine: boolean
  enhance: boolean
}

export interface Attachment { id: string; name: string; type: 'photo' | 'document'; file?: File; url?: string }

export interface Request {
  llm?: 'local' | 'api'
  provider?: string
  kind: Kind
  prompt: string
  agentId: string
  modelId: string
  settings: Settings
  photoMode?: PhotoMode
  attachments: Attachment[]
}

/** What the LLM hands back. `added` marks what the agent contributed. */
export interface Refined { parts: { text: string; added: boolean }[]; lyrics?: string }

/** What the backend says a running job is doing. `max` is 0 when there is nothing to count. */
export interface Progress { stage: string; value: number; max: number }

export interface Creation {
  mediaUrl?: string
  id: string
  kind: Kind
  prompt: string
  refined: string
  lyrics?: string
  agentId: string
  modelId: string
  settings: Settings
  seed: number
  at: number
  saved: boolean
}
