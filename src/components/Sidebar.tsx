import { Box, History, House, Info, LibraryBig, Monitor, Settings, UserRoundCog, type LucideIcon } from 'lucide-react'
import { useApp, type Page } from '../store'
import { Glide } from './Glide'
import { Logo, Name } from './Logo'

const NAV: [Page, string, LucideIcon][] = [
  ['home', 'Home', House], ['library', 'Library', LibraryBig], ['recent', 'Recent', History], ['agents', 'Agents', UserRoundCog],
  ['models', 'Models', Box], ['settings', 'Settings', Settings], ['about', 'About', Info],
]

const STATUS = { checking: ['Connecting', 'One moment'], on: ['Ready', 'All connected'], partly: ['Partly ready', 'See Models'], off: ['API is off', 'Start the API'] }

export function Sidebar() {
  const { page, setPage, link } = useApp()
  return (
    <aside className="sidebar">
      <svg className="hills" viewBox="0 0 157 150" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop className="s-pink" stopOpacity=".75" /><stop offset="1" className="s-blush" /></linearGradient>
          <linearGradient id="h2" x1="0.8" y1="0" x2="0.3" y2="1"><stop className="s-rose" /><stop offset="1" className="s-pink" stopOpacity=".7" /></linearGradient>
        </defs>
        <path className="sway" fill="url(#h1)" d="M0 48C34 20 66 0 104 0 128 0 146 8 157 18L190 30V170H-30V70Z" />
        <path className="sway two" fill="url(#h2)" d="M0 92C26 70 62 66 92 44 116 26 138 18 157 18L190 22V170H-30V112Z" />
      </svg>
      <div className="brand"><Logo /><b><Name /></b></div>
      <Glide as="nav" aria-label="Main">
        {NAV.map(([id, label, Icon]) => (
          <button key={id} className={page === id ? 'on' : ''} aria-current={page === id ? 'page' : undefined} aria-label={label} title={label} onClick={() => setPage(id)}>
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </Glide>
      <button className="status" title="Open Models" onClick={() => setPage('models')}>
        <i className={`dot ${link}`} />
        <span><b>{STATUS[link][0]}</b><small>{STATUS[link][1]}</small></span>
        <Monitor size={16} />
      </button>
    </aside>
  )
}
