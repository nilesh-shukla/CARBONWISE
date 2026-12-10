import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowRight, BarChart3, ChevronDown, ChevronLeft, ChevronRight, Clock3, Loader2, RefreshCw } from 'lucide-react'
import { api, type Calculation } from './api'
import { CATEGORY_META, CATEGORY_KEYS, breakdown, compareValues, formatKg, sameCoverage, totalOf } from './dashboardData'
import { Breakdown, Coverage, DeltaBadge } from './resultParts'
import { pageMotion } from './motionKit'
import './history.css'

export const HISTORY_PAGE_SIZE = 20

type Navigate = (view: 'calculator') => void

export function History({ setView }: { setView?: Navigate }) {
  const [items, setItems] = useState<Calculation[]>([])
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)

  async function loadPage(nextOffset: number) {
    setLoading(true)
    setError('')
    try {
      // One extra row tells us whether older records exist and gives the last
      // visible row something to compare against.
      const response = await api.history(nextOffset, HISTORY_PAGE_SIZE + 1)
      setItems(response.items)
      setOffset(response.offset)
      setOpenId(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load history')
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => { void loadPage(0) }, [])

  const visible = items.slice(0, HISTORY_PAGE_SIZE)
  const hasOlder = items.length > HISTORY_PAGE_SIZE
  const groups = groupByMonth(visible)

  return <motion.div className="page hist" {...pageMotion}>
    <div className="dash-toolbar">
      <div>
        <p className="eyebrow">Private to your account</p>
        <h2>Your calculation history</h2>
        <p className="muted">Every snapshot you’ve saved, newest first. Open one to see what it included.</p>
      </div>
      {setView && <button className="button dark" onClick={() => setView('calculator')}>New calculation <ArrowRight size={16} /></button>}
    </div>

    {loading ? (
      <div className="empty-card loading-state" role="status">
        <div className="state-icon loading-spin"><Loader2 size={30} /></div>
        <p>Loading your calculation history…</p>
        <div className="skeleton-list"><div className="skeleton-row" /><div className="skeleton-row" /><div className="skeleton-row" /></div>
      </div>
    ) : error ? (
      <div className="empty-card error-state">
        <div className="state-icon error-icon"><AlertTriangle size={28} /></div>
        <h3>Could not load history</h3>
        <p className="error" role="alert">{error}</p>
        <button className="button outline" onClick={() => { void loadPage(offset) }}><RefreshCw size={15} /> Retry</button>
      </div>
    ) : visible.length === 0 ? (
      <div className="dash-card hist-empty">
        <div className="feature-icon"><BarChart3 /></div>
        <h3>{offset === 0 ? 'No calculations yet' : 'No more calculations'}</h3>
        <p className="muted">{offset === 0 ? 'Your saved snapshots will appear here, so you can see how your footprint changes month to month.' : 'You have reached the end of your calculation history.'}</p>
        {offset === 0
          ? setView && <button className="button dark" onClick={() => setView('calculator')}>Calculate my footprint <ArrowRight size={16} /></button>
          : <button className="button outline" onClick={() => { void loadPage(Math.max(0, offset - HISTORY_PAGE_SIZE)) }}><ChevronLeft size={15} /> Newer calculations</button>}
      </div>
    ) : <>
      <div className="hist-groups">
        {groups.map((group) => <section key={`${offset}-${group.key}`} className="hist-group" aria-labelledby={`hist-${group.key}`}>
          <div className="hist-group-head"><h3 id={`hist-${group.key}`}>{group.label}</h3><span>{group.items.length} {group.items.length === 1 ? 'calculation' : 'calculations'}</span></div>
          <ul className="dash-card hist-list">
            {group.items.map((calc) => <HistoryRow key={calc.id} index={items.indexOf(calc)} calc={calc} older={items[items.indexOf(calc) + 1] ?? null} open={openId === calc.id} onToggle={() => setOpenId((id) => (id === calc.id ? null : calc.id))} />)}
          </ul>
        </section>)}
      </div>
      <nav className="hist-pagination" aria-label="History pages">
        <button className="button outline" disabled={offset === 0} onClick={() => { void loadPage(Math.max(0, offset - HISTORY_PAGE_SIZE)) }}><ChevronLeft size={15} /> Newer</button>
        <span>Records {offset + 1}–{offset + visible.length}</span>
        <button className="button outline" disabled={!hasOlder} onClick={() => { void loadPage(offset + HISTORY_PAGE_SIZE) }}>Older <ChevronRight size={15} /></button>
      </nav>
    </>}
  </motion.div>
}

type MonthGroup = { key: string; label: string; items: Calculation[] }

export function groupByMonth(items: Calculation[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const item of items) {
    const date = new Date(item.created_at)
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    let group = groups[groups.length - 1]
    if (!group || group.key !== key) {
      group = { key, label: date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), items: [] }
      groups.push(group)
    }
    group.items.push(item)
  }
  return groups
}

function HistoryRow({ calc, index, older, open, onToggle }: { calc: Calculation; index: number; older: Calculation | null; open: boolean; onToggle: () => void }) {
  const reduce = useReducedMotion()
  const date = new Date(calc.created_at)
  const shares = breakdown(calc.result)
  const pending = CATEGORY_KEYS.filter((key) => calc.result.categories[key]?.status === 'not_calculated' || key in calc.result.excluded_categories)
  const change = older && sameCoverage(calc.result, older.result) ? compareValues(totalOf(calc), totalOf(older)) : null
  const panelId = `hist-panel-${calc.id}`
  return <motion.li className={`hist-item${open ? ' open' : ''}`} initial={reduce ? false : { opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.28, delay: Math.min(index * 0.035, 0.4), ease: 'easeOut' }}>
    <button type="button" className="hist-row" aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
      <span className="hist-date">
        <strong>{date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</strong>
        <span>{date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</span>
      </span>
      <span className="hist-mix">
        <span className="hist-chips">
          {shares.map((row) => <span key={row.key} className="hist-chip"><i style={{ background: row.color }} />{row.label}</span>)}
          {pending.map((key) => <span key={key} className="hist-chip pending"><Clock3 size={11} />{CATEGORY_META[key].label}</span>)}
          {shares.length === 0 && pending.length === 0 && <span className="hist-chip">No categories</span>}
        </span>
        <span className="hist-bar" aria-hidden="true">{shares.map((row) => <motion.i key={row.key} style={{ background: row.color }} initial={reduce ? false : { width: '0%' }} animate={{ width: `${row.share}%` }} transition={{ duration: 0.6, delay: Math.min(index * 0.035, 0.4) + 0.1, ease: 'easeOut' }} />)}</span>
      </span>
      <span className="hist-status">{calc.result.total_is_partial ? <span className="hist-partial">Partial</span> : <span className="hist-complete">Complete</span>}</span>
      <span className="hist-total">
        <b>{formatKg(totalOf(calc), 2)} <small>kgCO₂</small></b>
        {change ? <DeltaBadge change={change} compact /> : <span className="hist-nodelta">{older ? 'Not comparable' : '—'}</span>}
      </span>
      <ChevronDown size={18} className="hist-chevron" aria-hidden="true" />
    </button>
    <AnimatePresence initial={false}>
      {open && <motion.div id={panelId} className="hist-panel" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>
        <div className="hist-panel-inner">
          <InputsUsed calc={calc} />
          <div className="hist-panel-grid">
            <div><Breakdown result={calc.result} titleId={`${panelId}-breakdown`} subtitle="This calculation, by source" /></div>
            <div><Coverage result={calc.result} titleId={`${panelId}-coverage`} subtitle="What this total includes" /></div>
          </div>
        </div>
      </motion.div>}
    </AnimatePresence>
  </motion.li>
}

function InputsUsed({ calc }: { calc: Calculation }) {
  const input = calc.input
  const rows = ([
    ['Electricity', input.electricity_kwh_per_month, 'kWh / month'], ['LPG', input.lpg_kg_per_month, 'kg / month'],
    ['Petrol', input.petrol_litres_per_month, 'litres / month'], ['Diesel', input.diesel_litres_per_month, 'litres / month'],
  ] as const).filter(([, value]) => value !== undefined && value !== null)
  return <dl className="hist-inputs" aria-label="Inputs used">
    {rows.map(([label, value, unit]) => <div key={label}><dt>{label}</dt><dd>{formatKg(value as number, (value as number) % 1 === 0 ? 0 : 2)} <span>{unit}</span></dd></div>)}
    <div><dt>Region</dt><dd>{input.region || 'India'}</dd></div>
  </dl>
}
