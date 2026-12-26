import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'

export const desktop = isTauri()
export const minimize = () => getCurrentWindow().minimize()
export const toggleMaximize = () => getCurrentWindow().toggleMaximize()
export const close = () => getCurrentWindow().close()

export interface Hardware { gpu: string | null; vram_gb: number | null; ram_gb: number }
export const hardware = async () => (desktop ? invoke<Hardware>('hardware') : null)
