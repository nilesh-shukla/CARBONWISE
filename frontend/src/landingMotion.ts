import { RefObject, useEffect, useLayoutEffect, useState } from 'react'

// Every effect here is progressive enhancement: content is fully visible by default.
// Hidden "before" states only apply under the `.motion-ok` class, which is added only
// when the browser supports IntersectionObserver and the user has not asked for
// reduced motion. Tests (jsdom) and reduced-motion users get the static page.

export function motionAllowed(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  if (typeof IntersectionObserver === 'undefined') return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function finePointer(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches
}

/** Adds `.motion-ok` to the root and reveals `[data-reveal]` descendants as they scroll into view. */
export function useReveal(rootRef: RefObject<HTMLElement>, enabled: boolean) {
  // Layout effect: the class must be set before the first paint, or below-the-fold
  // content would flash visible and then hide.
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!enabled || !root) return
    root.classList.add('motion-ok')
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' })
    root.querySelectorAll('[data-reveal]').forEach((el) => observer.observe(el))
    return () => {
      observer.disconnect()
      root.classList.remove('motion-ok')
    }
  }, [enabled, rootRef])
}

/** True once the element has been on screen (immediately true when motion is off). */
export function useInView(ref: RefObject<Element>, enabled: boolean): boolean {
  const [inView, setInView] = useState(!enabled)
  useEffect(() => {
    const el = ref.current
    if (!enabled || !el) { setInView(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setInView(true); observer.disconnect() }
    }, { threshold: 0.3 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [enabled, ref])
  return inView
}

/** Eases from 0 to `target` once `start` is true. Shows the exact target when motion is off. */
export function useCountUp(target: number, start: boolean, enabled: boolean, duration = 1200): number {
  const [value, setValue] = useState(enabled ? 0 : target)
  useEffect(() => {
    if (!enabled) { setValue(target); return }
    if (!start) return
    let frame = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration)
      setValue(p === 1 ? target : target * (1 - Math.pow(1 - p, 3)))
      if (p < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    // Safety net: if frames are paused (background tab, headless render), still land on the exact value.
    const done = window.setTimeout(() => { cancelAnimationFrame(frame); setValue(target) }, duration + 250)
    return () => { cancelAnimationFrame(frame); window.clearTimeout(done) }
  }, [target, start, enabled, duration])
  return value
}

/** Header state: whether the page is scrolled, scroll progress (as a CSS variable), and the section in view. */
export function useScrollSpy(rootRef: RefObject<HTMLElement>, sectionIds: readonly string[]): { scrolled: boolean; active: string | null } {
  const [scrolled, setScrolled] = useState(false)
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const root = rootRef.current
    const onScroll = () => {
      setScrolled(window.scrollY > 8)
      const doc = document.documentElement
      const max = doc.scrollHeight - doc.clientHeight
      root?.style.setProperty('--scroll-progress', String(max > 0 ? Math.min(1, window.scrollY / max) : 0))
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    // Deep links such as /#faq: the target didn't exist when the browser first looked
    // for it (React renders after load), so scroll to it once the page has mounted.
    const hashTarget = window.location.hash ? document.getElementById(decodeURIComponent(window.location.hash.slice(1))) : null
    hashTarget?.scrollIntoView?.()
    let observer: IntersectionObserver | undefined
    if (typeof IntersectionObserver !== 'undefined') {
      // A section counts as active while it crosses the middle band of the viewport.
      observer = new IntersectionObserver((entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id)
      }, { rootMargin: '-45% 0px -50% 0px' })
      for (const id of sectionIds) {
        const el = document.getElementById(id)
        if (el) observer.observe(el)
      }
    }
    return () => {
      window.removeEventListener('scroll', onScroll)
      observer?.disconnect()
    }
  }, [rootRef, sectionIds])
  return { scrolled, active }
}
