import { useLayoutEffect, useRef, type HTMLAttributes } from 'react'

/** A group of buttons with one highlight that slides to whichever button has the `on` class. */
export function Glide({ as: Tag = 'div', className = '', children, ...rest }: HTMLAttributes<HTMLElement> & { as?: 'div' | 'nav' }) {
  const box = useRef<HTMLDivElement>(null)
  const thumb = useRef<HTMLElement>(null)
  const place = () => {
    const t = thumb.current, on = box.current?.querySelector<HTMLElement>(':scope > .on')
    if (!t) return
    if (!on) { t.style.opacity = '0'; return }
    Object.assign(t.style, { opacity: '1', width: `${on.offsetWidth}px`, height: `${on.offsetHeight}px`, translate: `${on.offsetLeft}px ${on.offsetTop}px` })
  }
  useLayoutEffect(place)
  useLayoutEffect(() => {
    // When the group itself changes size the highlight should already be there, not chase it.
    const watch = new ResizeObserver(() => {
      const t = thumb.current
      if (!t) return
      t.style.transition = 'none'; place(); void t.offsetWidth; t.style.transition = ''
    })
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  return <Tag ref={box} className={`glide ${className}`} {...rest}><i className="thumb-on" ref={thumb} aria-hidden="true" />{children}</Tag>
}
