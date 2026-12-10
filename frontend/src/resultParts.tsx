import { motion } from 'framer-motion'
import { AlertTriangle, Check, CircleDashed, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { CalculationResult } from './api'
import { breakdown, coverageRows, formatKg, type Change } from './dashboardData'
import './dashboard.css'

// Result building blocks shared by the Overview and the Calculator result view.

const badgePop = { initial: { opacity: 0, scale: 0.85 }, animate: { opacity: 1, scale: 1 }, transition: { type: 'spring', stiffness: 380, damping: 20, delay: 0.3 } } as const
const rowIn = (index: number) => ({ initial: { opacity: 0, x: -6 }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.25, delay: 0.2 + index * 0.06 } })

export function DeltaBadge({ change, inverse = false, compact = false }: { change: Change | null; inverse?: boolean; compact?: boolean }) {
  if (!change) return null
  const label = compact ? '' : ' vs previous'
  if (change.direction === 'flat') return <motion.span className={`dash-delta flat${inverse ? ' inverse' : ''}`} {...badgePop}><Minus size={13} /> No change{label}</motion.span>
  const Icon = change.direction === 'down' ? TrendingDown : TrendingUp
  const sign = change.delta > 0 ? '+' : '−'
  const amount = change.percent !== null ? `${Math.abs(change.percent).toFixed(1)}%` : `${sign}${formatKg(Math.abs(change.delta))} kg`
  return <motion.span className={`dash-delta ${change.direction === 'down' ? 'good' : 'bad'}${inverse ? ' inverse' : ''}`} {...badgePop}><Icon size={13} /> {change.percent !== null && sign}{amount}{label}</motion.span>
}

export function Breakdown({ result, titleId, subtitle = 'Latest calculation, by source' }: { result: CalculationResult; titleId: string; subtitle?: string }) {
  const rows = breakdown(result)
  const top = rows[0]
  return <>
    <div className="dash-card-head"><div><h3 id={titleId}>Where it comes from</h3><p>{subtitle}</p></div></div>
    {rows.length === 0 ? <p className="muted">No supplied categories could be calculated.</p> : <>
      <div className="dash-stack" aria-hidden="true">{rows.map((row, index) => <motion.i key={row.key} style={{ background: row.color }} initial={{ width: 0 }} animate={{ width: `${row.share}%` }} transition={{ duration: 0.7, delay: 0.2 + index * 0.12, ease: 'easeOut' }} />)}</div>
      <ul className="dash-legend">
        {rows.map((row, index) => <motion.li key={row.key} {...rowIn(index)}><span className="legend" style={{ background: row.color }} /><span>{row.label}</span><b>{formatKg(row.value)} kg</b><em>{row.share.toFixed(0)}%</em></motion.li>)}
      </ul>
      {rows.length > 1 && top && top.value > 0 && <p className="dash-insight"><Sparkles size={14} /> {top.label} is your largest source this month.</p>}
    </>}
    <dl className="dash-scopes">
      <div><dt>Scope 2 · indirect</dt><dd>{formatKg(result.indirect_emissions_kg_co2)} kg</dd></div>
      <div><dt>Scope 1 · direct</dt><dd>{formatKg(result.direct_emissions_kg_co2)} kg</dd></div>
    </dl>
  </>
}

const COVERAGE_ICON = { calculated: <Check size={14} />, not_calculated: <AlertTriangle size={14} />, not_provided: <CircleDashed size={14} /> }
const COVERAGE_TEXT = { calculated: 'Calculated', not_calculated: 'Not calculated', not_provided: 'Not provided' }

export function Coverage({ result, titleId, subtitle = 'What the latest total includes' }: { result: CalculationResult; titleId: string; subtitle?: string }) {
  return <>
    <div className="dash-card-head"><div><h3 id={titleId}>Data coverage</h3><p>{subtitle}</p></div></div>
    <ul className="dash-coverage">
      {coverageRows(result).map((row, index) => <motion.li key={row.key} className={row.status} {...rowIn(index)}>
        <span className="dash-coverage-icon">{COVERAGE_ICON[row.status]}</span>
        <div><strong>{row.label}</strong>{row.reason && <small>{row.reason}</small>}</div>
        <span className="dash-coverage-status">{COVERAGE_TEXT[row.status]}</span>
      </motion.li>)}
    </ul>
    <p className="dash-scope-note">{result.footprint_scope_note}</p>
  </>
}
