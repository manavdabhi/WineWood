import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Backdrop } from './components/Backdrop'
import { Progress } from './components/Progress'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { usePresence } from './components/usePresence'
import { desktop } from './lib/desktop'
import { About } from './pages/About'
import { Agents } from './pages/Agents'
import { Gallery } from './pages/Gallery'
import { Home } from './pages/Home'
import { Models } from './pages/Models'
import { SettingsPage } from './pages/SettingsPage'
import { useApp, type Page } from './store'

const ORDER: Page[] = ['home', 'library', 'recent', 'agents', 'models', 'settings', 'about']

export function App() {
  const { page, notice, setNotice, pending, setPending, pendingText, accept } = useApp()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (pending) dialog.current?.showModal()
    else dialog.current?.close()
  }, [pending])
  // In a browser the app sits in a frame like a desktop window; in the desktop app it fills the real one.
  const [full, setFull] = useState(desktop)
  // Pages arrive from the direction the sidebar highlight is travelling.
  const move = useRef({ page, from: 1 })
  if (move.current.page !== page) move.current = { page, from: ORDER.indexOf(page) > ORDER.indexOf(move.current.page) ? 1 : -1 }
  const toast = usePresence(!!notice, 220), words = useRef('')
  if (notice) words.current = notice
  return (
    <div className={full ? 'desk full' : 'desk'}>
      <div className="window">
        <Backdrop />
        <Sidebar />
        <div className="body">
          <TopBar full={full} onToggleFull={() => setFull(f => !f)} />
          <div className="deck">
          <main key={page} className={`page page-${page}`} style={{ '--from': move.current.from } as CSSProperties}>
            {page === 'home' && <Home />}
            {page === 'library' && <Gallery savedOnly />}
            {page === 'recent' && <Gallery />}
            {page === 'agents' && <Agents />}
            {page === 'models' && <Models />}
            {page === 'settings' && <SettingsPage />}
            {page === 'about' && <About />}
          </main>
          <Progress />
          </div>
        </div>
        <dialog ref={dialog} className="card" style={{ margin: 'auto', maxWidth: 440, padding: 24, color: 'inherit' }}
          onCancel={() => setPending(null)} aria-label="Check model requirements">
          {pending && <><h2 style={{ overflowWrap: 'anywhere' }}>{pending.name}</h2>
            <p style={{ margin: '16px 0' }}>{pendingText}</p>
            <button className="pill" onClick={() => setPending(null)}>Cancel</button>{' '}
            <button className="primary" onClick={() => accept(pending)}>Use anyway</button></>}
        </dialog>
        {toast.shown && <button className={toast.leaving ? 'toast leaving' : 'toast'} role="status" onClick={() => setNotice('')}>{words.current}</button>}
      </div>
    </div>
  )
}
