import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import './pageStates.css'

/* ───────────── Skeleton loaders ─────────────
   Grey placeholders shaped like the real layout. The visible blocks are
   decorative; screen readers hear the status text instead. */

function Bone({ w, h, r, className = '' }: { w?: number | string; h?: number; r?: number; className?: string }) {
  return <span className={`sk ${className}`} style={{ width: w, height: h, borderRadius: r }} />
}

export function DashboardSkeleton({ label }: { label: string }) {
  return <div className="sk-page" role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true">
      <div className="sk-toolbar"><Bone w={90} h={10} /><Bone w={260} h={26} r={8} /><Bone w={340} h={12} /></div>
      <div className="sk-stats">
        <div className="sk-card sk-hero"><Bone w={140} h={12} /><Bone w={180} h={36} r={10} /><Bone w={110} h={22} r={999} /></div>
        {[0, 1].map((i) => <div key={i} className="sk-card"><Bone w={110} h={12} /><Bone w={120} h={28} r={8} /><Bone w="100%" h={30} r={6} /></div>)}
      </div>
      <div className="sk-grid">
        <div className="sk-card sk-chart"><Bone w={160} h={14} /><Bone w={120} h={10} /><div className="sk-bars">{[46, 70, 58, 84, 62, 90].map((h, i) => <Bone key={i} h={h * 1.5} r={6} />)}</div></div>
        <div className="sk-card"><Bone w={120} h={14} /><Bone w="100%" h={12} r={999} />{[0, 1, 2].map((i) => <Bone key={i} w="100%" h={14} />)}</div>
      </div>
    </div>
  </div>
}

export function HistorySkeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return <div className="sk-page" role="status">
    <span className="sr-only">{label}</span>
    <div aria-hidden="true">
      <div className="sk-group-head"><Bone w={120} h={12} /><Bone w={80} h={10} /></div>
      <div className="sk-card sk-list">
        {Array.from({ length: rows }, (_, i) => <div key={i} className="sk-row">
          <span className="sk-col"><Bone w={56} h={14} /><Bone w={42} h={10} /></span>
          <span className="sk-col sk-grow"><span className="sk-chips"><Bone w={84} h={20} r={999} /><Bone w={58} h={20} r={999} /></span><Bone w="70%" h={5} r={999} /></span>
          <Bone w={70} h={20} r={999} className="sk-hide-sm" />
          <span className="sk-col sk-end"><Bone w={96} h={16} /><Bone w={60} h={18} r={999} /></span>
        </div>)}
      </div>
    </div>
  </div>
}

/* ───────────── Illustrated empty / error states ───────────── */

type ArtKind = 'empty' | 'done' | 'error'

export function StateArt({ kind }: { kind: ArtKind }) {
  const reduce = useReducedMotion()
  const grow = (delay: number) => reduce ? {} : { initial: { scaleY: 0 }, animate: { scaleY: 1 }, transition: { duration: 0.5, delay, ease: 'easeOut' as const } }
  return <svg className={`state-art state-art--${kind}`} viewBox="0 0 140 110" aria-hidden="true">
    <circle cx="70" cy="58" r="46" className="art-halo" />
    {kind === 'error' ? <>
      <motion.g animate={reduce ? undefined : { y: [0, -4, 0] }} transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}>
        <path className="art-cloud" d="M44 72a16 16 0 0 1 2-31.8A22 22 0 0 1 88 36a18 18 0 0 1 8 36Z" />
        <path className="art-bolt" d="M72 46 63 61h9l-5 13 13-18h-9l5-10Z" />
      </motion.g>
      <motion.g className="art-drops" animate={reduce ? undefined : { opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity }}>
        <circle cx="52" cy="84" r="2.5" /><circle cx="70" cy="90" r="2.5" /><circle cx="88" cy="84" r="2.5" />
      </motion.g>
    </> : <>
      <line x1="34" y1="88" x2="106" y2="88" className="art-base" />
      <motion.rect x="42" y="64" width="14" height="24" rx="4" className="art-bar soft" style={{ originY: 1, transformBox: 'fill-box' }} {...grow(0.05)} />
      <motion.rect x="63" y="52" width="14" height="36" rx="4" className="art-bar" style={{ originY: 1, transformBox: 'fill-box' }} {...grow(0.15)} />
      <motion.rect x="84" y="70" width="14" height="18" rx="4" className="art-bar soft" style={{ originY: 1, transformBox: 'fill-box' }} {...grow(0.25)} />
      {kind === 'empty'
        ? <motion.g style={{ originX: '70px', originY: '52px' }} initial={reduce ? false : { scale: 0, rotate: -20 }} animate={reduce ? undefined : { scale: 1, rotate: [0, 6, -4, 0] }} transition={reduce ? undefined : { scale: { delay: 0.5, type: 'spring', stiffness: 260, damping: 14 }, rotate: { delay: 1, duration: 4, repeat: Infinity, ease: 'easeInOut' } }}>
          <path className="art-stem" d="M70 52V36" />
          <path className="art-leaf" d="M70 40c-10 0-16-6-16-14 9 0 16 5 16 14Z" />
          <path className="art-leaf alt" d="M70 36c0-9 7-15 17-15 0 9-7 15-17 15Z" />
        </motion.g>
        : <motion.g initial={reduce ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 300, damping: 16 }} style={{ originX: '70px', originY: '32px' }}>
          <circle cx="70" cy="32" r="12" className="art-check-bg" />
          <path d="m64 32 4.5 4.5L77 28" className="art-check" />
        </motion.g>}
    </>}
  </svg>
}

export function StateCard({ art, title, children, action, className = '' }: { art: ArtKind; title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return <motion.div className={`dash-card state-card state-card--${art} ${className}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}>
    <StateArt kind={art} />
    <h3>{title}</h3>
    {children}
    {action && <div className="state-action">{action}</div>}
  </motion.div>
}
