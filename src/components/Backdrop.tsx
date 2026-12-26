/** The window's artwork, drawn at the mockup's own coordinates and anchored to the top right. */
export function Backdrop() {
  return (
    <svg className="backdrop" viewBox="0 0 1232 644" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">
      <defs>
        <linearGradient id="lgA" x1="0" y1="0" x2="0" y2="1"><stop className="s-logo1" /><stop offset="1" className="s-logo2" /></linearGradient>
        <linearGradient id="lgB" x1="0" y1="0" x2="0" y2="1"><stop className="s-logo3" /><stop offset="1" className="s-logo1" /></linearGradient>
        <linearGradient id="tri1" x1="0.7" y1="0" x2="0.4" y2="1"><stop className="s-rose" /><stop offset="0.45" className="s-pink" /><stop offset="1" className="s-blush" stopOpacity="0.15" /></linearGradient>
        <linearGradient id="tri2" x1="0.2" y1="0" x2="0.6" y2="1"><stop className="s-pink" /><stop offset="1" className="s-deeprose" /></linearGradient>
        <linearGradient id="w1" x1="1" y1="0" x2="0.1" y2="0.7"><stop className="s-pink" stopOpacity="0.55" /><stop offset="0.66" className="s-blush" stopOpacity="0" /></linearGradient>
        <linearGradient id="w2" x1="1" y1="0" x2="0.12" y2="0.75"><stop className="s-wine" /><stop offset="0.3" className="s-wine2" /><stop offset="0.62" className="s-deeprose" stopOpacity="0.55" /><stop offset="0.86" className="s-pink" stopOpacity="0" /></linearGradient>
        <linearGradient id="w3" x1="1" y1="0" x2="0.2" y2="1"><stop className="s-deeprose" /><stop offset="0.55" className="s-rose" stopOpacity="0.6" /><stop offset="0.8" className="s-pink" stopOpacity="0" /></linearGradient>
        <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.42" stopColor="#fff" /><stop offset="0.78" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id="m"><rect width="1232" height="644" fill="url(#fade)" /></mask>
      </defs>
      <g mask="url(#m)">
        <path fill="url(#w1)" d="M470 262C560 212 640 268 730 262 850 254 900 206 990 150 1075 98 1150 78 1232 74V644H470Z" />
        <path fill="url(#w1)" opacity=".7" d="M560 318C650 222 760 258 850 262 930 266 980 236 1040 214V644H560Z" />
        <path fill="url(#w2)" d="M720 330C850 322 930 262 1010 202 1085 146 1150 116 1232 107V644H720Z" />
        <path fill="url(#w3)" d="M860 420C980 380 1040 300 1105 234 1150 190 1190 166 1232 156V644H860Z" />
        <path fill="url(#w1)" d="M900 300C980 262 1050 256 1130 246 1175 240 1205 226 1232 208V644H900Z" opacity=".55" />
      </g>
      <g className="shapes">
        <path d="M618 104 706 192" stroke="url(#tri1)" strokeWidth="15" strokeLinecap="round" opacity=".45" />
        <path d="M684 86 794 48 729 186Z" fill="none" stroke="url(#tri1)" strokeWidth="29" strokeLinejoin="round" />
        <path d="M828 102 794 156H855Z" fill="none" stroke="url(#tri2)" strokeWidth="22" strokeLinejoin="round" />
        <circle cx="921" cy="62" r="12.5" fill="none" stroke="url(#tri1)" strokeWidth="8.5" />
        <path className="f-pink" d="M910 141C911 150 913 152 921 153 913 154 911 156 910 165 909 156 907 154 899 153 907 152 909 150 910 141Z" />
      </g>
    </svg>
  )
}
