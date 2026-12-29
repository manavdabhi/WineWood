import { useCallback, useEffect, useRef, useState } from 'react'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { desktop } from '../lib/desktop'

const mode = matchMedia('(display-mode: fullscreen)')
const filled = () => !!document.fullscreenElement || mode.matches
const allowed = desktop || (document.fullscreenEnabled && matchMedia('(pointer: fine)').matches)

/**
 * Keeps WineWood in full screen. The desktop app and the launcher open that way. A page opened any other
 * way may only ask after a click, so the first click anywhere does it, and leaving on purpose is respected.
 */
export function useFullScreen() {
  const [full, setFull] = useState(desktop || filled())
  const want = useRef(true)

  useEffect(() => {
    if (desktop) return
    // An app window that did not open in full screen can at least take the whole screen until that first click.
    if (matchMedia('(display-mode: standalone)').matches && allowed && !filled()) { moveTo(0, 0); resizeTo(screen.availWidth, screen.availHeight) }
    const click = () => { if (allowed && want.current && !filled()) document.documentElement.requestFullscreen().catch(() => { want.current = false }) }
    const change = () => { const now = filled(); setFull(now); if (!now) want.current = false }
    // The system's file window drops full screen by itself, so the next click brings it back.
    const back = (e: Event) => { if (e.type === 'ww:file' || (e.target instanceof HTMLInputElement && e.target.type === 'file')) want.current = true }
    addEventListener('click', click, true); document.addEventListener('fullscreenchange', change); mode.addEventListener('change', change)
    for (const e of ['change', 'cancel', 'ww:file']) addEventListener(e, back, true)
    return () => {
      removeEventListener('click', click, true); document.removeEventListener('fullscreenchange', change); mode.removeEventListener('change', change)
      for (const e of ['change', 'cancel', 'ww:file']) removeEventListener(e, back, true)
    }
  }, [])

  /** Goes in or out. Returns false when only the F11 key can leave. */
  const toggle = useCallback(async () => {
    if (desktop) {
      const w = getCurrentWindow(), now = !(await w.isFullscreen())
      await w.setFullscreen(now); setFull(now)
    } else if (document.fullscreenElement) { want.current = false; await document.exitFullscreen() }
    else if (filled()) return false
    else await document.documentElement.requestFullscreen().catch(() => {})
    return true
  }, [])
  return { full, allowed, toggle }
}
