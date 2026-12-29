import { useEffect } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { desktop } from '../lib/desktop'

const mode = matchMedia('(display-mode: fullscreen)')
const filled = () => !!document.fullscreenElement || mode.matches
const allowed = document.fullscreenEnabled && matchMedia('(pointer: fine)').matches

/**
 * Keeps WineWood in full screen. The desktop app and the launcher open that way. A page opened any other
 * way may only ask after a click, so the first click anywhere does it, and leaving on purpose is respected.
 */
export function useFullScreen() {
  useEffect(() => {
    if (desktop) {
      // Browsers do this by themselves. The desktop app has to be told.
      const key = async (e: KeyboardEvent) => { if (e.key === 'F11') { e.preventDefault(); const w = getCurrentWindow(); await w.setFullscreen(!(await w.isFullscreen())) } }
      addEventListener('keydown', key)
      return () => removeEventListener('keydown', key)
    }
    if (!allowed) return
    let want = true
    // An app window that did not open in full screen can at least take the whole screen until that first click.
    if (matchMedia('(display-mode: standalone)').matches && !filled()) { moveTo(0, 0); resizeTo(screen.availWidth, screen.availHeight) }
    const click = () => { if (want && !filled()) document.documentElement.requestFullscreen().catch(() => { want = false }) }
    const change = () => { if (!filled()) want = false }
    // The system's file window drops full screen by itself, so the next click brings it back.
    const back = (e: Event) => { if (e.type === 'ww:file' || (e.target instanceof HTMLInputElement && e.target.type === 'file')) want = true }
    addEventListener('click', click, true); document.addEventListener('fullscreenchange', change); mode.addEventListener('change', change)
    for (const e of ['change', 'cancel', 'ww:file']) addEventListener(e, back, true)
    return () => {
      removeEventListener('click', click, true); document.removeEventListener('fullscreenchange', change); mode.removeEventListener('change', change)
      for (const e of ['change', 'cancel', 'ww:file']) removeEventListener(e, back, true)
    }
  }, [])
}
