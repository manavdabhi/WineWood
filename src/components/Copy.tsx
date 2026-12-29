import { Check, Copy as Two } from 'lucide-react'
import { useEffect, useState } from 'react'

async function toClipboard(text: string) {
  try { await navigator.clipboard.writeText(text); return true } catch { /* older or locked-down browsers: use the old way */ }
  const t = document.createElement('textarea')
  t.value = text; t.style.cssText = 'position:fixed;opacity:0'
  ;(document.querySelector('dialog[open]') ?? document.body).append(t); t.select()
  const ok = document.execCommand('copy'); t.remove()
  return ok
}

export function Copy({ text, label, className = 'pill' }: { text: string; label: string; className?: string }) {
  const [said, setSaid] = useState('')
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(''), 1800); return () => clearTimeout(t) }, [said])
  return (
    <button className={`${className} copy${said === 'Copied' ? ' did' : ''}`} onClick={async () => setSaid((await toClipboard(text)) ? 'Copied' : 'Select it and press Ctrl + C')}>
      {said === 'Copied' ? <Check size={15} strokeWidth={2.6} /> : <Two size={15} />}<span aria-live="polite">{said || label}</span>
    </button>
  )
}
