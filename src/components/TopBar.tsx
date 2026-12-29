import { Moon, Sun } from 'lucide-react'
import { useApp } from '../store'
import { Glide } from './Glide'
import { useFullScreen } from './useFullScreen'

export function TopBar() {
  const { theme, setTheme } = useApp()
  useFullScreen()
  return (
    <header className="topbar" data-tauri-drag-region>
      <Glide className="themes" role="group" aria-label="Appearance">
        <button className={theme === 'light' ? 'on' : ''} aria-label="Light" aria-pressed={theme === 'light'} onClick={() => setTheme('light')}><Sun size={17} /><span>Light</span></button>
        <button className={theme === 'dark' ? 'on' : ''} aria-label="Dark" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}><Moon size={17} /><span>Dark</span></button>
      </Glide>
    </header>
  )
}
