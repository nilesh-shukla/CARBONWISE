import { useMemo } from 'react'
import { motionAllowed, useCountUp } from './landingMotion'
import { formatKg } from './dashboardData'

// Shared workspace motion. Framer animations respect the user's reduced-motion
// setting through <MotionConfig reducedMotion="user"> in Workspace; CSS ones are
// switched off by the global prefers-reduced-motion rule in styles.css.

/** Page enter/exit used by every workspace view inside <AnimatePresence mode="wait">. */
export const pageMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28, ease: 'easeOut' } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.15, ease: 'easeIn' } },
} as const

/** A number that counts up to its value. Shows the exact value at once when motion is off
 *  (reduced motion, or test environments), so the final text is always correct. */
export function CountUp({ value, digits = 1, duration = 900 }: { value: number; digits?: number; duration?: number }) {
  const enabled = useMemo(motionAllowed, [])
  const shown = useCountUp(value, true, enabled, duration)
  return <>{formatKg(shown, digits)}</>
}
