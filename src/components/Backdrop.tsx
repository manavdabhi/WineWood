import { useEffect, useRef, type CSSProperties } from 'react'

const W = 1232, H = 644
/** One wave on its own layer, so the browser can slide it without redrawing anything. */
const Wave = ({ n, fill, d, opacity }: { n: number; fill: string; d: string; opacity?: number }) => (
  <div className={`layer drift w${n}`}><svg viewBox={`0 0 ${W} ${H}`} opacity={opacity}><path fill={`url(#${fill})`} mask="url(#fadeDown)" d={d} /></svg></div>
)
/** One shape, placed by its position in the original artwork. `depth` is how far it follows the pointer. */
const Shape = ({ name, box: [x, y, w, h], depth, children }: { name: string; box: number[]; depth: number; children: React.ReactNode }) => (
  <div className="layer shape" style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, '--depth': depth } as CSSProperties}>
    <svg className={name} viewBox={`${x} ${y} ${w} ${h}`}>{children}</svg>
  </div>
)
// left %, size px, seconds, delay, sideways sway px
const BUBBLES = [[22, 7, 19, 0, 24], [31, 4, 24, 7, -18], [43, 10, 27, 13, 30], [52, 5, 21, 4, -26], [58, 14, 31, 18, 22], [65, 6, 18, 10, -20], [71, 9, 25, 2, 28], [77, 4, 20, 15, -16], [82, 12, 29, 8, 26], [87, 6, 22, 20, -24], [92, 8, 26, 5, 18], [96, 5, 19, 12, -14]]

/** The window's artwork, drawn at the mockup's own coordinates, anchored to the top right, always slowly moving. */
export function Backdrop() {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    let frame = 0
    const move = (e: PointerEvent) => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        box.current?.style.setProperty('--mx', (e.clientX / innerWidth - 0.5).toFixed(3))
        box.current?.style.setProperty('--my', (e.clientY / innerHeight - 0.5).toFixed(3))
      })
    }
    addEventListener('pointermove', move, { passive: true })
    return () => { removeEventListener('pointermove', move); cancelAnimationFrame(frame) }
  }, [])
  return (
    <div className="backdrop" aria-hidden="true" ref={box}>
      <svg className="defs" width="0" height="0"><defs>
        <linearGradient id="lgA" x1="0" y1="0" x2="0" y2="1"><stop className="s-logo1" /><stop offset="1" className="s-logo2" /></linearGradient>
        <linearGradient id="lgB" x1="0" y1="0" x2="0" y2="1"><stop className="s-logo3" /><stop offset="1" className="s-logo1" /></linearGradient>
        <linearGradient id="tri1" x1="0.7" y1="0" x2="0.4" y2="1"><stop className="s-rose" /><stop offset="0.45" className="s-pink" /><stop offset="1" className="s-blush" stopOpacity="0.15" /></linearGradient>
        <linearGradient id="tri2" x1="0.2" y1="0" x2="0.6" y2="1"><stop className="s-pink" /><stop offset="1" className="s-deeprose" /></linearGradient>
        <linearGradient id="w1" x1="1" y1="0" x2="0.1" y2="0.7"><stop className="s-pink" stopOpacity="0.55" /><stop offset="0.66" className="s-blush" stopOpacity="0" /></linearGradient>
        <linearGradient id="w2" x1="1" y1="0" x2="0.12" y2="0.75"><stop className="s-wine" /><stop offset="0.3" className="s-wine2" /><stop offset="0.62" className="s-deeprose" stopOpacity="0.55" /><stop offset="0.86" className="s-pink" stopOpacity="0" /></linearGradient>
        <linearGradient id="w3" x1="1" y1="0" x2="0.2" y2="1"><stop className="s-deeprose" /><stop offset="0.55" className="s-rose" stopOpacity="0.6" /><stop offset="0.8" className="s-pink" stopOpacity="0" /></linearGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.42" stopColor="#fff" /><stop offset="0.78" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="fadeDown" maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}><rect width={W} height={H} fill="url(#fade)" /></mask>
      </defs></svg>
      <div className="art">
        <Wave n={1} fill="w1" d="M470 262C560 212 640 268 730 262 850 254 900 206 990 150 1075 98 1150 78 1232 74V644H470Z" />
        <Wave n={2} fill="w1" opacity={0.7} d="M560 318C650 222 760 258 850 262 930 266 980 236 1040 214V644H560Z" />
        <Wave n={3} fill="w2" d="M720 330C850 322 930 262 1010 202 1085 146 1150 116 1232 107V644H720Z" />
        <Wave n={4} fill="w3" d="M860 420C980 380 1040 300 1105 234 1150 190 1190 166 1232 156V644H860Z" />
        <Wave n={5} fill="w1" opacity={0.55} d="M900 300C980 262 1050 256 1130 246 1175 240 1205 226 1232 208V644H900Z" />
        <div className="shapes">
          <Shape name="stick" box={[608, 94, 108, 108]} depth={14}><path d="M618 104 706 192" stroke="url(#tri1)" strokeWidth="15" strokeLinecap="round" opacity=".45" /></Shape>
          <Shape name="big" box={[666, 30, 146, 174]} depth={26}><path d="M684 86 794 48 729 186Z" fill="none" stroke="url(#tri1)" strokeWidth="29" strokeLinejoin="round" /></Shape>
          <Shape name="small" box={[780, 88, 90, 82]} depth={44}><path d="M828 102 794 156H855Z" fill="none" stroke="url(#tri2)" strokeWidth="22" strokeLinejoin="round" /></Shape>
          <Shape name="ring" box={[902, 43, 38, 38]} depth={60}><circle cx="921" cy="62" r="12.5" fill="none" stroke="url(#tri1)" strokeWidth="8.5" /></Shape>
          <Shape name="twinkle" box={[898, 140, 24, 26]} depth={34}><path className="f-pink" d="M910 141C911 150 913 152 921 153 913 154 911 156 910 165 909 156 907 154 899 153 907 152 909 150 910 141Z" /></Shape>
          <Shape name="twinkle late" box={[570, 58, 14, 15]} depth={20}><path className="f-pink" transform="translate(65 -17) scale(.56)" d="M910 141C911 150 913 152 921 153 913 154 911 156 910 165 909 156 907 154 899 153 907 152 909 150 910 141Z" /></Shape>
        </div>
      </div>
      <div className="bubbles">{BUBBLES.map(([x, size, time, wait, sway], i) => <i key={i} style={{ left: `${x}%`, width: size, height: size, animationDuration: `${time}s`, animationDelay: `-${wait}s`, '--sway': `${sway}px` } as CSSProperties} />)}</div>
    </div>
  )
}
