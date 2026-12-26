import { useState } from 'react'
import { Glide } from '../components/Glide'
import { AGENTS } from '../lib/agents'
import type { Kind } from '../lib/types'
import { useApp } from '../store'

export function Agents() {
  const { kind, agent, pickAgent, setPage } = useApp()
  const [tab, setTab] = useState<Kind>(kind)
  const list = AGENTS.filter(a => a.kind === tab)
  return (
    <div className="inner">
      <div className="title"><div><h1>Agents</h1><p>Each one knows a field and improves your prompt for it.</p></div>
        <Glide className="seg" role="group" aria-label="Agent type"><button className={tab === 'image' ? 'on' : ''} onClick={() => setTab('image')}>Image agents</button><button className={tab === 'music' ? 'on' : ''} onClick={() => setTab('music')}>Song agents</button></Glide></div>
      <ul className="grid agents swap" key={tab}>
        {list.map(a => {
          const on = agent[a.kind] === a.id
          return (
            <li key={a.id}><button className={on ? 'card agent on' : 'card agent'} aria-pressed={on} onClick={() => { pickAgent(a.id); setPage('home') }}>
              <span className="ic"><a.icon size={22} /></span><b>{a.name}</b><span>{a.makes}</span><small>{a.focus}</small>
            </button></li>
          )
        })}
      </ul>
    </div>
  )
}
