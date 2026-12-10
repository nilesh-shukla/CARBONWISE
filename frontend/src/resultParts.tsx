import { AlertTriangle, Check, CircleDashed, Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import type { CalculationResult } from './api'
import { breakdown, coverageRows, formatKg, type Change } from './dashboardData'
import './dashboard.css'

// Result building blocks shared by the Overview and the Calculator result view.

export function DeltaBadge({ change, inverse = false, compact = false }: { change: Change | null; inverse?: boolean; compact?: boolean }) {
  if (!change) return null
  const label = compact ? '' : ' vs previous'
  if (change.direction === 'flat') return <span className={`dash-delta flat${inverse ? ' inverse' : ''}`}><Minus size={13} /> No change{label}</span>
  const Icon = change.direction === 'down' ? TrendingDown : TrendingUp
  const sign = change.delta > 0 ? '+' : '−'
  const amount = change.percent !== null ? `${Math.abs(change.percent).toFixed(1)}%` : `${sign}${formatKg(Math.abs(change.delta))} kg`
  return <span className={`dash-delta ${change.direction === 'down' ? 'good' : 'bad'}${inverse ? ' inverse' : ''}`}><Icon size={13} /> {change.percent !== null && sign}{amount}{label}</span>
}

export function Breakdown({ result, titleId, subtitle = 'Latest calculation, by source' }: { result: CalculationResult; titleId: string; subtitle?: string }) {
  const rows = breakdown(result)
  const top = rows[0]
  return <>
    <div className="dash-card-head"><div><h3 id={titleId}>Where it comes from</h3><p>{subtitle}</p></div></div>
    {rows.length === 0 ? <p className="muted">No supplied categories could be calculated.</p> : <>
      <div className="dash-stack" aria-hidden="true">{rows.map((row) => <i key={row.key} style={{ width: `${row.share}%`, background: row.color }} />)}</div>
      <ul className="dash-legend">
        {rows.map((row) => <li key={row.key}><span className="legend" style={{ background: row.color }} /><span>{row.label}</span><b>{formatKg(row.value)} kg</b><em>{row.share.toFixed(0)}%</em></li>)}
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
      {coverageRows(result).map((row) => <li key={row.key} className={row.status}>
        <span className="dash-coverage-icon">{COVERAGE_ICON[row.status]}</span>
        <div><strong>{row.label}</strong>{row.reason && <small>{row.reason}</small>}</div>
        <span className="dash-coverage-status">{COVERAGE_TEXT[row.status]}</span>
      </li>)}
    </ul>
    <p className="dash-scope-note">{result.footprint_scope_note}</p>
  </>
}
