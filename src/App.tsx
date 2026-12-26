import { useState } from 'react'
import { Backdrop } from './components/Backdrop'
import { Sidebar } from './components/Sidebar'
import { TopBar } from './components/TopBar'
import { desktop } from './lib/desktop'
import { About } from './pages/About'
import { Agents } from './pages/Agents'
import { Gallery } from './pages/Gallery'
import { Home } from './pages/Home'
import { Models } from './pages/Models'
import { SettingsPage } from './pages/SettingsPage'
import { useApp } from './store'

export function App() {
  const { page, notice, setNotice } = useApp()
  // In a browser the app sits in a frame like a desktop window; in the desktop app it fills the real one.
  const [full, setFull] = useState(desktop)
  return (
    <div className={full ? 'desk full' : 'desk'}>
      <div className="window">
        <Backdrop />
        <Sidebar />
        <div className="body">
          <TopBar full={full} onToggleFull={() => setFull(f => !f)} />
          <main key={page} className={`page page-${page}`}>
            {page === 'home' && <Home />}
            {page === 'library' && <Gallery savedOnly />}
            {page === 'recent' && <Gallery />}
            {page === 'agents' && <Agents />}
            {page === 'models' && <Models />}
            {page === 'settings' && <SettingsPage />}
            {page === 'about' && <About />}
          </main>
        </div>
        {notice && <button className="toast" role="status" onClick={() => setNotice('')}>{notice}</button>}
      </div>
    </div>
  )
}
