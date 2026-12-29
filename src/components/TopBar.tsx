import { Minus, Moon, Square, Sun, X } from 'lucide-react'
import * as win from '../lib/desktop'
import { useApp } from '../store'
import { Glide } from './Glide'
import { useFullScreen } from './useFullScreen'

export function TopBar() {
  const { theme, setTheme, setNotice } = useApp()
  const { full, allowed, toggle } = useFullScreen()
  return (
    <header className="topbar" data-tauri-drag-region>
      <Glide className="themes" role="group" aria-label="Appearance">
        <button className={theme === 'light' ? 'on' : ''} aria-label="Light" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={17} /><span>Light</span></button>
        <button className={theme === 'dark' ? 'on' : ''} aria-label="Dark" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={17} /><span>Dark</span></button>
      </Glide>
      <div className="winbtns">
        <button aria-label="Minimize" title={win.desktop ? 'Minimize' : 'Works in the desktop app'} disabled={!win.desktop} onClick={win.minimize}><Minus size={18} /></button>
        <button aria-label={full ? 'Leave full screen' : 'Full screen'} title={full ? 'Leave full screen' : 'Full screen'} disabled={!allowed} data-full onClick={async () => { if (!(await toggle())) setNotice('Press F11 to leave full screen.') }}><Square size={14} strokeWidth={2.4} /></button>
        <button className="x" aria-label="Close" title="Close" onClick={async () => { if (!(await win.close())) setNotice('Close this browser tab to leave WineWood.') }}><X size={18} /></button>
      </div>
    </header>
  )
}
