import { useState } from 'react'
import { Composer } from '../components/Composer'
import { Name } from '../components/Logo'
import { SettingsPanel } from '../components/SettingsPanel'
import { Stage } from '../components/Stage'
import { useApp } from '../store'

export function Home() {
  const { job } = useApp()
  const active = !!job
  // The panel starts open, and tucks itself away while there is a result to look at.
  const [idlePanel, setIdlePanel] = useState(true)
  const [workPanel, setWorkPanel] = useState(false)
  const panel = active ? workPanel : idlePanel
  const toggle = () => (active ? setWorkPanel(!workPanel) : setIdlePanel(!idlePanel))
  return (
    <div className={active ? 'home active' : 'home'}>
      {job ? <Stage job={job} /> : (
        <div className="hero">
          <span className="version">v1.0.0</span>
          <p className="tag">Create • Explore • Enjoy<i /></p>
          <h1><Name /></h1>
          <p className="lead">Your Local AI Creation Studio</p>
        </div>
      )}
      <div className={panel ? 'desk-row' : 'desk-row shut'}>
        <Composer panel={panel} onPanel={toggle} />
        <SettingsPanel open={panel} onToggle={toggle} />
      </div>
    </div>
  )
}
