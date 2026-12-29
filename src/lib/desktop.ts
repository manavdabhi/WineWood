import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'

export const desktop = isTauri()
export const minimize = () => getCurrentWindow().minimize()

export interface Hardware { gpu: string | null; vram_gb: number | null; ram_gb: number }
let known: Promise<Hardware | null> | undefined
/** The computer's own parts, read once: they do not change while the app is open. */
export const hardware = () => (known ??= desktop ? invoke<Hardware>('hardware').catch(() => null) : Promise.resolve(null))

/** Closes the app. A browser only allows it for windows the launcher opened, so this says whether it worked. */
export async function close() {
  if (desktop) { await getCurrentWindow().close(); return true }
  window.close()
  await new Promise(done => setTimeout(done, 400))
  return false
}
