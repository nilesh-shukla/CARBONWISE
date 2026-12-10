import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'

/** How far (px, after resistance) the user must pull before releasing triggers a refresh. */
export const PULL_THRESHOLD = 70
const MAX_PULL = 110
const RESISTANCE = 0.5

/**
 * Touch-only pull-to-refresh for the page scroll. Starts only when the page is
 * scrolled to the very top, so normal scrolling is never hijacked. Mouse and
 * keyboard users keep the existing Retry/refresh paths.
 */
export function usePullToRefresh(onRefresh: () => Promise<void>, enabled = true) {
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const startY = useRef<number | null>(null)
  const pullRef = useRef(0)
  const busy = useRef(false)
  const refreshRef = useRef(onRefresh)
  refreshRef.current = onRefresh

  useEffect(() => {
    if (!enabled) return
    function onStart(event: TouchEvent) {
      if (busy.current || event.touches.length !== 1 || window.scrollY > 0) { startY.current = null; return }
      startY.current = event.touches[0].clientY
    }
    function onMove(event: TouchEvent) {
      if (startY.current === null || busy.current) return
      const dy = event.touches[0].clientY - startY.current
      if (dy <= 0 || window.scrollY > 0) { if (pullRef.current) { pullRef.current = 0; setPull(0) } return }
      const next = Math.min(dy * RESISTANCE, MAX_PULL)
      pullRef.current = next
      setPull(next)
      // Stop the browser's own overscroll/reload while we're showing our indicator.
      if (event.cancelable) event.preventDefault()
    }
    async function onEnd() {
      if (startY.current === null) return
      startY.current = null
      const reached = pullRef.current >= PULL_THRESHOLD
      pullRef.current = 0
      if (!reached) { setPull(0); return }
      busy.current = true
      setRefreshing(true)
      setPull(PULL_THRESHOLD)
      try { await refreshRef.current() } finally {
        busy.current = false
        setRefreshing(false)
        setPull(0)
      }
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: false })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [enabled])

  return { pull, refreshing, indicator: <PullIndicator pull={pull} refreshing={refreshing} /> }
}

function PullIndicator({ pull, refreshing }: { pull: number; refreshing: boolean }) {
  const progress = Math.min(pull / PULL_THRESHOLD, 1)
  const ready = progress >= 1
  // Portalled to <body>: the page wrapper is transformed during transitions, which would break position: fixed.
  return createPortal(<>
    <motion.div className={`ptr${ready ? ' ready' : ''}`} aria-hidden="true" initial={false}
      animate={{ y: pull > 0 || refreshing ? Math.max(pull, 0) * 0.8 : -48, opacity: pull > 4 || refreshing ? 1 : 0, scale: 0.6 + progress * 0.4 }}
      transition={pull > 0 && !refreshing ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 30 }}>
      <motion.span className="ptr-icon" animate={refreshing ? { rotate: 360 } : { rotate: progress * 270 }}
        transition={refreshing ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : { duration: 0 }}>
        <RefreshCw size={18} />
      </motion.span>
    </motion.div>
    {refreshing && <span className="sr-only" role="status">Refreshing…</span>}
  </>, document.body)
}
