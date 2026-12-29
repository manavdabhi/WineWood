import type { Creation } from './types'

interface Picker { showSaveFilePicker?: (o: object) => Promise<{ name: string; remove?: () => Promise<void>; createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }> }

export type Format = 'png' | 'jpg' | 'webp' | 'mp3' | 'wav' | 'flac'
const TYPE: Record<Format, string> = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac' }

/** A file name anyone can recognise later, safe on every system. */
export const fileName = (c: Creation, format: Format) => {
  const words = c.prompt.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
  return `WineWood ${[...words].slice(0, 50).join('').trim() || c.seed}.${format}`
}

// The copy the page shows may be cached without permission to read it, so ask for a fresh one.
const get = (c: Creation, format: Format) => fetch(`${c.mediaUrl}?format=${format}`, { cache: 'no-store' })
  .catch(() => { throw new Error('Cannot get the file. Check that the WineWood API is running.') })
  .then(async r => { if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? 'Cannot get the file.'); return r.blob() })

/** Saves a creation on this computer in the chosen format, starting in Pictures or Music. Gives a line to show, or '' if the person changed their mind. */
export async function keep(c: Creation, format: Format): Promise<string> {
  const name = fileName(c, format), image = c.kind === 'image'
  const pick = (window as Picker).showSaveFilePicker
  if (pick) {
    // Asked for first: the browser forgets the click while a long song is being converted.
    const place = await pick.call(window, { id: image ? 'ww-images' : 'ww-music', startIn: image ? 'pictures' : 'music', suggestedName: name, types: [{ description: format.toUpperCase(), accept: { [TYPE[format]]: ['.' + format] } }] })
      .catch((e: Error) => { if (e.name === 'AbortError') return null; return undefined })
      .finally(() => dispatchEvent(new Event('ww:file')))
    if (place === null) return ''
    if (place) {
      try {
        const file = await get(c, format), out = await place.createWritable()
        await out.write(file); await out.close()
        return `Saved as ${place.name}`
      } catch (e) { await place.remove?.().catch(() => {}); throw e }
    }
    // Otherwise this browser will not let us choose a place, so download it instead.
  }
  const file = await get(c, format), a = document.createElement('a')
  a.href = URL.createObjectURL(file); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return 'Saved to your Downloads folder'
}
