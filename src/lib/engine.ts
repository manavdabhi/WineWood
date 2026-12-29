import type { Catalog } from './models'
import type { Progress, Refined, Request } from './types'

const api = 'http://127.0.0.1:8000/api'

export async function call<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
  const response = await fetch(api + path, {
    signal,
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  }).catch(() => { throw new Error('Cannot reach WineWood. Start the FastAPI backend on port 8000.') })
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(typeof error.detail === 'string' ? error.detail : error.detail?.[0]?.msg ?? 'Request failed')
  }
  return response.json()
}

export const localModels = (signal: AbortSignal) => call<Catalog>('/models/local', signal)

export const jobProgress = (id: string, signal: AbortSignal) => call<Progress>('/progress/' + id, signal)

export const listModels = (signal: AbortSignal) => call<{ models: string[] }>('/models', signal)

function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = () => reject(new Error('Cannot read photo'))
    reader.readAsDataURL(file)
  })
}

export const engine = {
  demo: false,
  status: { title: 'WineWood', detail: 'FastAPI · ComfyUI' },

  async refine({ attachments, ...req }: Request, attempt: number, signal: AbortSignal) {
    const docs = attachments.filter(f => f.type === 'document')
    let context = ''
    if (req.settings.rag) {
      for (const doc of docs) {
        if (!doc.file || !/\.(txt|md)$/i.test(doc.name)) throw new Error('Attach a TXT or Markdown document.')
        if (doc.file.size > 128000) throw new Error('Document too large')
        context += '\n' + await doc.file.text()
        if (context.length > 32000) throw new Error('Use up to 32,000 characters of document text.')
      }
    }
    return call<Refined>('/refine', signal, { ...req, attempt, context })
  },

  async generate({ attachments, ...req }: Request, refined: string, lyrics: string | undefined, seed: number, jobId: string, signal: AbortSignal) {
    const photos = req.kind === 'image' ? await Promise.all(attachments.filter(f => f.type === 'photo').map(f => {
      if (!f.file || f.file.size > 10000000) throw new Error('Choose photos up to 10 MB each.')
      return encode(f.file)
    })) : []
    const result = await call<{ id: string; mediaUrl: string }>('/generate', signal, { ...req, refined, lyrics, seed, photos, jobId })
    return { id: result.id, mediaUrl: new URL(result.mediaUrl, api).href }
  },
}
