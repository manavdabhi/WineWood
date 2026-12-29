import type { Creation } from './types'

interface Picker { showSaveFilePicker?: (o: object) => Promise<{ name: string; createWritable: () => Promise<{ write: (b: Blob) => Promise<void>; close: () => Promise<void> }> }> }

/** A file name anyone can recognise later, safe on every system. */
export const fileName = (c: Creation, end = c.kind === 'image' ? 'png' : 'flac') => {
  const words = c.prompt.replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()
  return `WineWood ${[...words].slice(0, 50).join('').trim() || c.seed}.${end}`
}

/** Music from the cloud is not always FLAC. */
const SOUND: Record<string, string> = { 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg' }

/** Saves a creation on this computer, starting in Pictures or Music. Gives a line to show, or '' if the person changed their mind. */
export async function keep(c: Creation): Promise<string> {
  // The copy the page shows may be cached without permission to read it, so ask for a fresh one.
  const file = await fetch(c.mediaUrl!, { cache: 'no-store' }).then(r => (r.ok ? r.blob() : Promise.reject())).catch(() => { throw new Error('Cannot get the file. Check that the WineWood API is running.') })
  const image = c.kind === 'image', end = image ? 'png' : SOUND[file.type] ?? 'flac', name = fileName(c, end)
  const pick = (window as Picker).showSaveFilePicker
  if (pick) {
    try {
      const place = await pick.call(window, { id: image ? 'ww-images' : 'ww-music', startIn: image ? 'pictures' : 'music', suggestedName: name, types: [{ description: image ? 'Picture' : 'Music', accept: image ? { 'image/png': ['.png'] } : { [end === 'flac' ? 'audio/flac' : file.type]: ['.' + end] } }] })
      const out = await place.createWritable()
      await out.write(file); await out.close()
      return `Saved as ${place.name}`
    } catch (e) {
      if ((e as Error).name === 'AbortError') return ''
      // Anything else: this browser will not let us choose a place, so download it instead.
    } finally { dispatchEvent(new Event('ww:file')) }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  return 'Saved to your Downloads folder'
}
