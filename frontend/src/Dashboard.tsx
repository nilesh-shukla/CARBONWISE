import { useEffect, useId, useState, type ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { AlertTriangle, ArrowRight, BarChart3, Check, Clock3, Flame, Loader2, RefreshCw, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { api, type Calculation } from './api'
import {
  CATEGORY_META, buildSeries, calculatedKeys, categoryEmissions, compareValues,
  formatKg, mediumDate, niceMax, sameCoverage, shortDate, totalOf, type SeriesPoint,
} from './dashboardData'
import { Breakdown, Coverage, DeltaBadge } from './resultParts'
import { CountUp, pageMotion } from './motionKit'
import { DashboardSkeleton, StateArt, StateCard } from './pageStates'
import { usePullToRefresh } from './pullToRefresh'
import './dashboard.css'

const HISTORY_WINDOW = 12

type Navigate = (view: 'calculator' | 'history') => void

export function Dashboard({ setView }: { setView: Navigate }) {
  const [items, setItems] = useState<Calculation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  // quiet: refresh in place (pull-to-refresh) without swapping the page for the skeleton.
  async function load(quiet = false) {
    if (!quiet) setLoading(true)
    setError('')
    try {
      const response = await api.history(0, HISTORY_WINDOW)
      setItems(response.items)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your latest calculation')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void load() }, [])
  const { indicator } = usePullToRefresh(() => load(true), !loading)

  return <motion.div className="page dash" {...pageMotion}>
    {indicator}
    {loading ? (
      <DashboardSkeleton label="Loading your latest calculation…" />
    ) : error ? (
      <StateCard art="error" title="Could not load your dashboard" action={<button className="button outline" onClick={() => { void load() }}><RefreshCw size={15} /> Retry</button>}>
        <p>We couldn’t reach your saved calculations. Check your connection and try again.</p>
        <p className="error" role="alert">{error}</p>
      </StateCard>
    ) : items.length === 0 ? <WelcomeCard onStart={() => setView('calculator')} /> : <Overview items={items} setView={setView} />}
  </motion.div>
}

function useStagger() {
  const reduce = useReducedMotion()
  const container: Variants = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }
  const item: Variants = reduce
    ? { hidden: { opacity: 1 }, show: { opacity: 1 } }
    : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } } }
  return { container, item }
}

/* ───────────── First visit ───────────── */

function WelcomeCard({ onStart }: { onStart: () => void }) {
  const { container, item } = useStagger()
  const steps = [
    { icon: <Sparkles size={18} />, title: 'Enter a typical month', text: 'Electricity from your bill, LPG from your cylinder refills. Skip anything you don’t know.' },
    { icon: <ShieldCheck size={18} />, title: 'Verified factors are applied', text: 'CEA grid factor for electricity, IPCC default for LPG — with full provenance.' },
    { icon: <BarChart3 size={18} />, title: 'Track it over time', text: 'Each calculation is saved privately, so your overview fills in as you go.' },
  ]
  return <motion.section className="dash-welcome" variants={container} initial="hidden" animate="show" aria-labelledby="dash-welcome-title">
    <motion.div className="dash-welcome-head" variants={item}>
      <p className="eyebrow">Get started</p>
      <h2 id="dash-welcome-title">Your first baseline starts here</h2>
      <p className="muted">A two-minute calculation gives you a clear, honest starting point for your household’s monthly CO₂.</p>
      <button className="button dark large" onClick={onStart}>Calculate my footprint <ArrowRight size={16} /></button>
    </motion.div>
    <div className="dash-welcome-art"><StateArt kind="empty" /></div>
    <ol className="dash-steps">
      {steps.map((step, index) => <motion.li key={step.title} variants={item}>
        <span className="dash-step-icon">{step.icon}</span>
        <span className="dash-step-num">0{index + 1}</span>
        <h3>{step.title}</h3>
        <p>{step.text}</p>
      </motion.li>)}
    </ol>
    <motion.div className="dash-support" variants={item}>
      <span className="dash-support-label">What we can calculate today</span>
      <ul>
        <li><span className="pill ok"><Check size={12} /> Electricity</span></li>
        <li><span className="pill ok"><Check size={12} /> LPG</span></li>
        <li><span className="pill pending"><Clock3 size={12} /> Petrol · factor pending</span></li>
        <li><span className="pill pending"><Clock3 size={12} /> Diesel · factor pending</span></li>
      </ul>
    </motion.div>
  </motion.section>
}

/* ───────────── With history ───────────── */

function Overview({ items, setView }: { items: Calculation[]; setView: Navigate }) {
  const { container, item } = useStagger()
  const latest = items[0]
  const previous = items[1] ?? null
  const series = buildSeries(items)
  const comparable = previous !== null && sameCoverage(latest.result, previous.result)
  const totalChange = comparable ? compareValues(totalOf(latest), totalOf(previous)) : null
  const covered = calculatedKeys(latest.result).length

  return <motion.div variants={container} initial="hidden" animate="show">
    <motion.div className="dash-toolbar" variants={item}>
      <div>
        <p className="eyebrow">Latest snapshot · {mediumDate(latest.created_at)}</p>
        <h2>Welcome back</h2>
        <p className="muted">Here’s how your household’s monthly footprint is tracking across {items.length === 1 ? 'your first calculation' : `your last ${items.length} calculations`}.</p>
      </div>
      <button className="button dark" onClick={() => setView('calculator')}>New calculation <ArrowRight size={16} /></button>
    </motion.div>

    <div className="dash-stats">
      <motion.section className="dash-card dash-hero dash-lift" variants={item} whileHover={{ y: -3 }} aria-label="Latest monthly footprint">
        <span className="dash-label">Latest monthly footprint</span>
        <strong className="dash-value"><CountUp value={totalOf(latest)} /> <small>kgCO₂</small></strong>
        <div className="dash-hero-foot">
          {previous === null
            ? <span className="dash-note">Your first calculation — add another to see change.</span>
            : comparable
              ? <DeltaBadge change={totalChange} inverse />
              : <span className="dash-note">Different activities than last time, so not directly comparable.</span>}
          <span className="dash-note">{covered} of 4 categories calculated</span>
        </div>
        {latest.result.total_is_partial && <span className="dash-partial"><AlertTriangle size={13} /> Partial — a supplied activity could not be calculated</span>}
      </motion.section>
      <CategoryStat variants={item} icon={<Zap size={16} />} categoryKey="electricity" latest={latest} previous={previous} series={series} />
      <CategoryStat variants={item} icon={<Flame size={16} />} categoryKey="lpg" latest={latest} previous={previous} series={series} />
    </div>

    <div className="dash-grid">
      <motion.section className="dash-card dash-trend" variants={item} aria-labelledby="dash-trend-title">
        <div className="dash-card-head">
          <div><h3 id="dash-trend-title">Monthly footprint over time</h3><p>Total kgCO₂ per calculation</p></div>
        </div>
        {series.length > 1 ? <TrendChart points={series} /> : <div className="dash-trend-empty"><BarChart3 size={22} /><p>Your trend appears after your second calculation.</p><button className="button outline" onClick={() => setView('calculator')}>Add a calculation <ArrowRight size={15} /></button></div>}
      </motion.section>
      <motion.section className="dash-card" variants={item} aria-labelledby="dash-breakdown-title"><Breakdown result={latest.result} titleId="dash-breakdown-title" /></motion.section>
      <motion.section className="dash-card dash-recent" variants={item} aria-labelledby="dash-recent-title">
        <div className="dash-card-head">
          <div><h3 id="dash-recent-title">Recent calculations</h3><p>Saved privately to your account</p></div>
          <button className="dash-link" onClick={() => setView('history')}>View all <ArrowRight size={14} /></button>
        </div>
        <ul>
          {items.slice(0, 3).map((calc, index) => <motion.li key={calc.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.35 + index * 0.07 }}>
            <span className="history-icon"><BarChart3 size={16} /></span>
            <div><strong>{mediumDate(calc.created_at)}</strong><span>{calc.result.total_is_partial ? 'Partial calculation' : 'Complete for supplied inputs'}</span></div>
            <b>{formatKg(totalOf(calc), 2)} <small>kgCO₂</small></b>
          </motion.li>)}
        </ul>
      </motion.section>
      <motion.section className="dash-card" variants={item} aria-labelledby="dash-coverage-title"><Coverage result={latest.result} titleId="dash-coverage-title" /></motion.section>
    </div>
  </motion.div>
}

function CategoryStat({ categoryKey, icon, latest, previous, series, variants }: { categoryKey: 'electricity' | 'lpg'; icon: ReactNode; latest: Calculation; previous: Calculation | null; series: SeriesPoint[]; variants: Variants }) {
  const meta = CATEGORY_META[categoryKey]
  const value = categoryEmissions(latest.result, categoryKey)
  const status = latest.result.categories[categoryKey]?.status ?? 'not_provided'
  const change = previous ? compareValues(value, categoryEmissions(previous.result, categoryKey)) : null
  return <motion.section className="dash-card dash-stat dash-lift" variants={variants} whileHover={{ y: -3 }} aria-label={`${meta.label} emissions`}>
    <span className="dash-label"><span className="dash-stat-icon" style={{ color: meta.color }}>{icon}</span>{meta.label}</span>
    {value !== null
      ? <strong className="dash-value"><CountUp value={value} /> <small>kgCO₂</small></strong>
      : <strong className="dash-value dash-value-empty">{status === 'not_calculated' ? 'Not calculated' : 'Not provided'}</strong>}
    <div className="dash-stat-foot">
      <span className="dash-note">{meta.scope}</span>
      {change ? <DeltaBadge change={change} compact /> : null}
    </div>
    <Sparkline values={series.map((point) => point[categoryKey])} color={meta.color} />
  </motion.section>
}

function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const known = values.map((value, index) => ({ value, index })).filter((point): point is { value: number; index: number } => point.value !== null)
  if (known.length < 2) return null
  const width = 120, height = 34
  const max = Math.max(...known.map((point) => point.value)) || 1
  const step = width / Math.max(1, values.length - 1)
  const path = known.map((point, i) => `${i === 0 ? 'M' : 'L'}${(point.index * step).toFixed(1)},${(height - 3 - (point.value / max) * (height - 6)).toFixed(1)}`).join(' ')
  return <svg className="dash-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true"><motion.path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.35, ease: 'easeOut' }} /></svg>
}

function TrendChart({ points }: { points: SeriesPoint[] }) {
  const [active, setActive] = useState<number | null>(null)
  const gradientId = `dash-area-${useId().replace(/:/g, '')}`
  const W = 640, H = 230, padL = 46, padR = 18, padT = 18, padB = 32
  const yMax = niceMax(Math.max(...points.map((point) => point.total)))
  const innerW = W - padL - padR, innerH = H - padT - padB
  const x = (i: number) => padL + (i * innerW) / (points.length - 1)
  const y = (v: number) => padT + innerH * (1 - v / yMax)
  const line = points.map((point, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(point.total).toFixed(1)}`).join(' ')
  const area = `${line} L${x(points.length - 1).toFixed(1)},${padT + innerH} L${padL},${padT + innerH} Z`
  const labelEvery = Math.max(1, Math.ceil(points.length / 5))
  const shown = active ?? points.length - 1
  const activePoint = points[shown]
  const summary = `Monthly footprint across ${points.length} calculations, from ${formatKg(points[0].total)} to ${formatKg(points[points.length - 1].total)} kgCO₂.`
  return <div className="dash-chart" onMouseLeave={() => setActive(null)}>
    <div className="dash-chart-readout" aria-live="polite">
      <motion.strong key={shown} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>{formatKg(activePoint.total)} <small>kgCO₂</small></motion.strong>
      <span>{mediumDate(activePoint.createdAt)}{active === null ? ' · latest' : ''}</span>
    </div>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary}>
      <defs><linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#50c878" stopOpacity="0.28" /><stop offset="100%" stopColor="#50c878" stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map((t) => <g key={t}>
        <line x1={padL} x2={W - padR} y1={y(yMax * t)} y2={y(yMax * t)} className="dash-grid-line" />
        <text x={padL - 10} y={y(yMax * t) + 4} textAnchor="end" className="dash-axis">{formatKg(yMax * t, 0)}</text>
      </g>)}
      <motion.path d={area} fill={`url(#${gradientId})`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.5 }} />
      <motion.path d={line} fill="none" className="dash-line" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1, delay: 0.15, ease: 'easeInOut' }} />
      {points.map((point, i) => <g key={point.id}>
        {(i % labelEvery === 0 || i === points.length - 1) && <text x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} className="dash-axis">{shortDate(point.createdAt)}</text>}
        <motion.g initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.25 + (i / Math.max(1, points.length - 1)) * 0.9, type: 'spring', stiffness: 420, damping: 18 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <circle cx={x(i)} cy={y(point.total)} r={i === shown ? 5.5 : 3.5} className={i === shown ? 'dash-dot active' : 'dash-dot'} />
        </motion.g>
        <rect x={x(i) - innerW / (points.length - 1) / 2} y={padT} width={innerW / (points.length - 1)} height={innerH} fill="transparent" onMouseEnter={() => setActive(i)} />
      </g>)}
      {active !== null && <line x1={x(active)} x2={x(active)} y1={padT} y2={padT + innerH} className="dash-cursor" />}
    </svg>
    <table className="sr-only">
      <caption>Monthly footprint by calculation date</caption>
      <thead><tr><th scope="col">Date</th><th scope="col">kgCO₂</th></tr></thead>
      <tbody>{points.map((point) => <tr key={point.id}><td>{mediumDate(point.createdAt)}</td><td>{formatKg(point.total, 2)}</td></tr>)}</tbody>
    </table>
  </div>
}
