import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, ArrowRight, Check, ChevronDown, CircleDashed, Clock3, Flame, History as HistoryIcon, Loader2, MapPin, RotateCcw, ShieldCheck, Zap, Fuel, CheckCircle2, Pencil, LayoutDashboard } from 'lucide-react'
import { api, type Calculation, type CalculationInput, type CalculationResult } from './api'
import { CYLINDER_SIZES, EMPTY_FORM, buildInput, formFromInput, monthlyAmounts, previewStatus, type FieldKey, type FormState, type Parsed, type PreviewStatus } from './calculatorForm'
import { compareValues, formatKg, mediumDate, sameCoverage, totalOf, type Change } from './dashboardData'
import { Breakdown, Coverage, DeltaBadge } from './resultParts'
import { CountUp, pageMotion } from './motionKit'
import './calculator.css'

type Navigate = (view: 'dashboard' | 'history') => void

export function Calculator({ setView }: { setView: Navigate }) {
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [fuelsOpen, setFuelsOpen] = useState(false)
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [previous, setPrevious] = useState<Calculation | null>(null)
  const [saved, setSaved] = useState<{ calc: Calculation; previous: Calculation | null } | null>(null)

  useEffect(() => {
    let active = true
    // Only for "use my last inputs" and the comparison; failure just hides both.
    api.history(0, 1).then((page) => { if (active) setPrevious(page.items[0] ?? null) }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const amounts = monthlyAmounts(form)
  const { input, errors, supplied } = buildInput(form)
  const shownErrors = touched ? errors : {}
  const update = (patch: Partial<FormState>) => { setForm((current) => ({ ...current, ...patch })); setError('') }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setTouched(true)
    setError('')
    if (Object.keys(errors).length > 0) { setError('Fix the highlighted values first.'); return }
    if (supplied === 0) { setError('Add at least one activity to calculate.'); return }
    setBusy(true)
    try {
      const calc = await api.calculate(input)
      setSaved({ calc, previous })
      setPrevious(calc)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Calculation failed')
    } finally {
      setBusy(false)
    }
  }

  function applyLastInputs() {
    if (!previous) return
    setForm(formFromInput(previous.input))
    if (previous.input.petrol_litres_per_month != null || previous.input.diesel_litres_per_month != null) setFuelsOpen(true)
    setTouched(false)
    setError('')
  }

  function startOver() {
    setSaved(null)
    setForm(EMPTY_FORM)
    setFuelsOpen(false)
    setTouched(false)
  }

  if (saved) return <ResultView saved={saved.calc} previous={saved.previous} onEdit={() => setSaved(null)} onNew={startOver} setView={setView} />

  const fuelsFilled = (['petrol', 'diesel'] as const).filter((key) => amounts[key].kind !== 'blank').length

  return <motion.div className="page calc" {...pageMotion}>
    <div className="dash-toolbar">
      <div>
        <p className="eyebrow">Monthly · India</p>
        <h2>What does your household use?</h2>
        <p className="muted">Add what you know for a typical month. Blank fields stay out of the result — they’re never treated as zero.</p>
      </div>
      {previous && <button type="button" className="button outline" onClick={applyLastInputs}><RotateCcw size={15} /> Use my last inputs</button>}
    </div>

    <form className="calc-layout" onSubmit={submit} noValidate>
      <div className="calc-main">
        <section className="dash-card calc-section" aria-labelledby="calc-home-title">
          <SectionHead num="01" titleId="calc-home-title" title="Home energy" text="Your electricity bill and cooking gas." />

          <AmountField id="calc-electricity" icon={<Zap size={16} />} label="Grid electricity" unit={form.billMonths === 2 ? 'kWh / 2 months' : 'kWh / month'} value={form.electricity} onChange={(electricity) => update({ electricity })} error={shownErrors.electricity}
            hint="Use “units consumed” on your bill — 1 unit is 1 kWh."
            extra={<Segmented label="Bill period" value={form.billMonths} onChange={(billMonths) => update({ billMonths })} options={[{ value: 1, label: '1 month' }, { value: 2, label: '2 months' }]} />}
            derived={form.billMonths === 2 ? derivedText(amounts.electricity, 'kWh per month') : null} />

          <div className="calc-field">
            <div className="calc-field-head">
              <span className="calc-field-label"><span className="calc-field-icon lpg"><Flame size={16} /></span>LPG for cooking</span>
              <Segmented label="LPG entry method" value={form.lpgMode} onChange={(lpgMode) => update({ lpgMode })} options={[{ value: 'kg', label: 'I know kg' }, { value: 'cylinders', label: 'Count cylinders' }]} />
            </div>
            {form.lpgMode === 'kg'
              ? <AmountInput id="calc-lpg" hideLabel label="LPG consumption" unit="kg / month" value={form.lpg} onChange={(lpg) => update({ lpg })} error={shownErrors.lpg} hint="A full domestic cylinder holds 14.2 kg of gas." />
              : <div className="calc-cylinders">
                <AmountInput id="calc-lpg-refills" label="Refills per month" unit="refills" value={form.lpgRefills} onChange={(lpgRefills) => update({ lpgRefills })} error={shownErrors.lpg} hint="One refill every two months is 0.5." />
                <label className="calc-select">Cylinder size
                  <select value={form.cylinderKg} onChange={(event) => update({ cylinderKg: Number(event.target.value) })}>
                    {CYLINDER_SIZES.map((size) => <option key={size.kg} value={size.kg}>{size.label}</option>)}
                  </select>
                </label>
              </div>}
            {form.lpgMode === 'cylinders' && derivedText(amounts.lpg, 'kg per month')}
          </div>
        </section>

        <section className={`dash-card calc-section calc-fuels${fuelsOpen ? ' open' : ''}`}>
          <button type="button" className="calc-fuels-toggle" aria-expanded={fuelsOpen} aria-controls="calc-fuels-body" onClick={() => setFuelsOpen((open) => !open)}>
            <SectionHead num="02" title="Transport fuels" text="Petrol and diesel for household vehicles." />
            <span className="calc-fuels-meta">
              {fuelsFilled > 0 && <span className="calc-count">{fuelsFilled} added</span>}
              <span className="pill pending"><Clock3 size={12} /> Factor pending</span>
              <ChevronDown size={18} className="calc-chevron" />
            </span>
          </button>
          <AnimatePresence initial={false}>
            {fuelsOpen && <Collapse>
              <div id="calc-fuels-body" className="calc-fuels-body">
                <p className="calc-callout"><AlertTriangle size={15} /> No verified fuel density is available yet, so petrol and diesel can’t be converted to CO₂. If you add them, they’re saved with your calculation but left out of the total, and the result is marked partial.</p>
                <div className="calc-fuel-grid">
                  <AmountField id="calc-petrol" icon={<Fuel size={16} />} label="Petrol" unit="litres / month" value={form.petrol} onChange={(petrol) => update({ petrol })} error={shownErrors.petrol} />
                  <AmountField id="calc-diesel" icon={<Fuel size={16} />} label="Diesel" unit="litres / month" value={form.diesel} onChange={(diesel) => update({ diesel })} error={shownErrors.diesel} />
                </div>
              </div>
            </Collapse>}
          </AnimatePresence>
        </section>
      </div>

      <aside className="dash-card calc-summary" aria-labelledby="calc-summary-title">
        <h3 id="calc-summary-title">Before you calculate</h3>
        <p className="calc-summary-lead">What happens to each activity:</p>
        <ul className="calc-preview">
          {(['electricity', 'lpg', 'petrol', 'diesel'] as FieldKey[]).map((key) => <PreviewRow key={key} field={key} parsed={amounts[key]} />)}
        </ul>
        <div className="calc-region"><MapPin size={14} /><span>Region <b>India</b> · national grid factor (CEA)</span></div>
        {error && <motion.div key={error} className="error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -6, 6, -3, 3, 0] }} transition={{ duration: 0.4 }}>{error}</motion.div>}
        <button className="button dark full large" disabled={busy}>{busy ? <><Loader2 size={16} className="button-spinner" /> Calculating…</> : <>Calculate &amp; save <ArrowRight size={16} /></>}</button>
        <p className="calc-privacy"><ShieldCheck size={14} /> Saved privately to your history. Only you can see it.</p>
      </aside>
    </form>
  </motion.div>
}

function Collapse({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  return <motion.div className="calc-collapse" initial={reduce ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }} transition={{ duration: 0.22, ease: 'easeOut' }}>{children}</motion.div>
}

function SectionHead({ num, title, text, titleId }: { num: string; title: string; text: string; titleId?: string }) {
  return <div className="calc-section-head"><span className="calc-num">{num}</span><div><h3 id={titleId}>{title}</h3><p>{text}</p></div></div>
}

function derivedText(parsed: Parsed, unit: string) {
  return parsed.kind === 'value' ? <motion.p className="calc-derived" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>= <b>{formatKg(parsed.value, parsed.value % 1 === 0 ? 0 : 2)}</b> {unit}</motion.p> : null
}

function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void }) {
  const thumbId = useId()
  return <div className="calc-seg" role="group" aria-label={label}>
    {options.map((option) => <button type="button" key={option.value} aria-pressed={option.value === value} onClick={() => onChange(option.value)}>
      {option.value === value && <motion.span layoutId={`seg-${thumbId}`} className="calc-seg-thumb" aria-hidden="true" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
      <span className="calc-seg-label">{option.label}</span>
    </button>)}
  </div>
}

function AmountInput({ id, label, unit, value, onChange, error, hint, hideLabel = false }: { id: string; label: string; unit: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; hideLabel?: boolean }) {
  const describedBy = [error ? `${id}-error` : '', hint ? `${id}-hint` : ''].filter(Boolean).join(' ') || undefined
  return <div className="calc-input">
    <label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>{label}</label>
    <div className={`calc-input-wrap${error ? ' invalid' : ''}`}>
      <input id={id} type="text" inputMode="decimal" autoComplete="off" placeholder="Not provided" value={value} onChange={(event) => onChange(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={describedBy} />
      <span>{unit}</span>
    </div>
    {error ? <small id={`${id}-error`} className="calc-error">{error}</small> : hint ? <small id={`${id}-hint`} className="calc-hint">{hint}</small> : null}
  </div>
}

function AmountField({ id, icon, label, extra, derived, ...input }: { id: string; icon: ReactNode; label: string; unit: string; value: string; onChange: (value: string) => void; error?: string; hint?: string; extra?: ReactNode; derived?: ReactNode }) {
  return <div className="calc-field">
    <div className="calc-field-head">
      <span className="calc-field-label"><span className="calc-field-icon">{icon}</span>{label}</span>
      {extra}
    </div>
    <AmountInput id={id} label={label} hideLabel {...input} />
    {derived}
  </div>
}

const FIELD_LABEL: Record<FieldKey, string> = { electricity: 'Electricity', lpg: 'LPG', petrol: 'Petrol', diesel: 'Diesel' }
const FIELD_UNIT: Record<FieldKey, string> = { electricity: 'kWh', lpg: 'kg', petrol: 'L', diesel: 'L' }
const PREVIEW: Record<PreviewStatus, { icon: ReactNode; text: string }> = {
  calculate: { icon: <Check size={13} />, text: 'Will be calculated' },
  zero: { icon: <Check size={13} />, text: 'Recorded as zero' },
  blank: { icon: <CircleDashed size={13} />, text: 'Left out' },
  pending: { icon: <Clock3 size={13} />, text: 'Saved, not calculated' },
  invalid: { icon: <AlertTriangle size={13} />, text: 'Check this value' },
}

function PreviewRow({ field, parsed }: { field: FieldKey; parsed: Parsed }) {
  const status = previewStatus(field, parsed)
  return <li className={`calc-preview-row ${status}`}>
    <motion.span key={status} className="calc-preview-icon" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 20 }}>{PREVIEW[status].icon}</motion.span>
    <span className="calc-preview-name">{FIELD_LABEL[field]}{parsed.kind === 'value' && <em> {formatKg(parsed.value, parsed.value % 1 === 0 ? 0 : 2)} {FIELD_UNIT[field]}</em>}</span>
    <span className="calc-preview-status">{PREVIEW[status].text}</span>
  </li>
}

/* ───────────── Result ───────────── */

function ResultView({ saved, previous, onEdit, onNew, setView }: { saved: Calculation; previous: Calculation | null; onEdit: () => void; onNew: () => void; setView: Navigate }) {
  const comparable = previous !== null && sameCoverage(saved.result, previous.result)
  const change = comparable ? compareValues(totalOf(saved), totalOf(previous)) : null
  return <motion.div className="page calc" {...pageMotion}>
    <div className="dash-toolbar">
      <div>
        <p className="eyebrow calc-saved"><CheckCircle2 size={14} /> Saved to your history · {mediumDate(saved.created_at)}</p>
        <h2>Your footprint snapshot</h2>
        <p className="muted">{previous === null ? 'This is your first baseline. Recalculate next month to see how it changes.' : comparable ? 'Compared with your previous calculation.' : 'Your previous calculation covered different activities, so the totals aren’t compared.'}</p>
      </div>
      <div className="calc-actions">
        <button type="button" className="button outline" onClick={onEdit}><Pencil size={15} /> Edit inputs</button>
        <button type="button" className="button outline" onClick={onNew}><RotateCcw size={15} /> New calculation</button>
        <button type="button" className="button dark" onClick={() => setView('dashboard')}><LayoutDashboard size={15} /> Go to overview</button>
      </div>
    </div>
    <ResultCard result={saved.result} change={change} input={saved.input} />
    <button type="button" className="dash-link calc-history-link" onClick={() => setView('history')}><HistoryIcon size={14} /> See all calculations</button>
  </motion.div>
}

export function ResultCard({ result, change = null, input }: { result: CalculationResult; change?: Change | null; input?: CalculationInput }) {
  const ids = useId().replace(/:/g, '')
  const used = input ? ([
    ['Electricity', input.electricity_kwh_per_month, 'kWh'], ['LPG', input.lpg_kg_per_month, 'kg'],
    ['Petrol', input.petrol_litres_per_month, 'L'], ['Diesel', input.diesel_litres_per_month, 'L'],
  ] as const).filter(([, value]) => value !== undefined && value !== null) : []
  return <div className="calc-result">
    <motion.section className="dash-card dash-hero calc-result-hero" aria-label="Monthly footprint result" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35, ease: 'easeOut' }}>
      <span className="dash-label">Total for the activities you supplied</span>
      <strong className="dash-value"><CountUp value={result.total_emissions_kg_co2} digits={2} /> <small>kgCO₂ / month</small></strong>
      <div className="dash-hero-foot">
        {result.total_is_partial
          ? <span className="dash-partial"><AlertTriangle size={13} /> Partial — a supplied activity could not be calculated</span>
          : <span className="calc-complete"><Check size={13} /> Complete for the inputs you provided</span>}
        <DeltaBadge change={change} inverse />
      </div>
      {used.length > 0 && <ul className="calc-used" aria-label="Inputs used">
        {used.map(([label, value, unit]) => <li key={label}>{label} <b>{formatKg(value as number, (value as number) % 1 === 0 ? 0 : 2)} {unit}</b></li>)}
      </ul>}
    </motion.section>
    <div className="calc-result-grid">
      <motion.section className="dash-card" aria-labelledby={`${ids}-breakdown`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.12, ease: 'easeOut' }}><Breakdown result={result} titleId={`${ids}-breakdown`} subtitle="This calculation, by source" /></motion.section>
      <motion.section className="dash-card" aria-labelledby={`${ids}-coverage`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.2, ease: 'easeOut' }}><Coverage result={result} titleId={`${ids}-coverage`} subtitle="What this total includes" /></motion.section>
    </div>
  </div>
}
