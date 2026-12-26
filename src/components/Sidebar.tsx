import { Box, History, House, Info, LibraryBig, Monitor, Settings, UserRoundCog, type LucideIcon } from 'lucide-react'
import { engine } from '../lib/engine'
import { useApp, type Page } from '../store'
import { Glide } from './Glide'
import { Logo, Name } from './Logo'

const NAV: [Page, string, LucideIcon][] = [
  ['home', 'Home', House], ['library', 'Library', LibraryBig], ['recent', 'Recent', History], ['agents', 'Agents', UserRoundCog],
  ['models', 'Models', Box], ['settings', 'Settings', Settings], ['about', 'About', Info],
]

export function Sidebar() {
  const { page, setPage } = useApp()
  return (
    <aside className="sidebar">
      <svg className="hills" viewBox="0 0 157 150" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop className="s-pink" stopOpacity=".75" /><stop offset="1" className="s-blush" /></linearGradient>
          <linearGradient id="h2" x1="0.8" y1="0" x2="0.3" y2="1"><stop className="s-rose" /><stop offset="1" className="s-pink" stopOpacity=".7" /></linearGradient>
        </defs>
        <path fill="url(#h1)" d="M0 48C34 20 66 0 104 0 128 0 146 8 157 18V150H0Z" />
        <path fill="url(#h2)" d="M0 92C26 70 62 66 92 44 116 26 138 18 157 18V150H0Z" />
      </svg>
      <div className="brand"><Logo /><b><Name /></b></div>
      <Glide as="nav" aria-label="Main">
        {NAV.map(([id, label, Icon]) => (
          <button key={id} className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} aria-label={label} title={label} onClick={() => setPage(id)}>
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </Glide>
      <div className="status">
        <i className={engine.demo ? 'dot demo' : 'dot'} />
        <div><b>{engine.status.title}</b><small>{engine.status.detail}</small></div>
        <Monitor size={16} />
      </div>
    </aside>
  )
}
