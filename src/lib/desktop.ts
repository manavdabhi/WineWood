import { invoke, isTauri } from '@tauri-apps/api/core'

export const desktop = isTauri()

export interface Hardware { gpu: string | null; vram_gb: number | null; ram_gb: number }
let known: Promise<Hardware | null> | undefined
/** The computer's own parts, read once: they do not change while the app is open. */
export const hardware = () => (known ??= desktop ? invoke<Hardware>('hardware').catch(() => null) : Promise.resolve(null))
