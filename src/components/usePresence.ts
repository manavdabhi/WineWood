import { useEffect, useState } from 'react'

/** Keeps something on screen just long enough to animate out after `open` turns false. */
export function usePresence(open: boolean, ms = 170) {
  const [here, setHere] = useState(open)
  useEffect(() => {
    if (open) { setHere(true); return }
    const t = setTimeout(() => setHere(false), ms)
    return () => clearTimeout(t)
  }, [open, ms])
  return { shown: open || here, leaving: here && !open }
}
