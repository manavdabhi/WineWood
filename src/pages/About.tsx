import { Logo, Name } from '../components/Logo'
import { AGENTS } from '../lib/agents'
import { engine } from '../lib/engine'

export function About() {
  return (
    <div className="inner narrow">
      <section className="card about-card"><Logo size={92} /><h1><Name /></h1><p>Your Local AI Creation Studio</p><span className="ver">v1.0.0</span>
        <p className="long">Write what you want in your own words. One of {AGENTS.length} agents turns it into a proper prompt, you check it, and a model on your computer makes the image or the music.</p>
        {engine.demo && <p className="long">This version is the interface only. The models are not connected yet, so every result is a sample.</p>}
      </section>
    </div>
  )
}
