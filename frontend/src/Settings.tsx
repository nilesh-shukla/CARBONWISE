import { useState, type ReactNode } from 'react'
import { motion, useReducedMotion, type Variants } from 'framer-motion'
import { CalendarDays, Check, Clock3, Monitor, Moon, Palette, Sun, Download, ExternalLink, FileJson, FileSpreadsheet, Info, Loader2, LogOut, Mail, MonitorSmartphone, ShieldCheck } from 'lucide-react'
import { api, type User } from './api'
import { FACTORS } from './Landing'
import { downloadFile, exportFilename, fetchAllCalculations, toCsv, toJson } from './settingsExport'
import { pageMotion } from './motionKit'
import { useTheme, type ThemePref } from './theme'
import './settings.css'

type ExportState = { kind: 'idle' } | { kind: 'busy'; format: 'csv' | 'json' } | { kind: 'done'; count: number; format: 'csv' | 'json' } | { kind: 'error'; message: string }

export function Settings({ user, onLogout }: { user: User; onLogout: () => Promise<void> }) {
  const reduce = useReducedMotion()
  const [exportState, setExportState] = useState<ExportState>({ kind: 'idle' })
  const container: Variants = { hidden: {}, show: { transition: { staggerChildren: reduce ? 0 : 0.06 } } }
  const item: Variants = reduce ? { hidden: { opacity: 1 }, show: { opacity: 1 } } : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } } }
  const memberSince = new Date(user.created_at).toLocaleDateString(undefined, { dateStyle: 'long' })

  async function exportHistory(format: 'csv' | 'json') {
    setExportState({ kind: 'busy', format })
    try {
      const items = await fetchAllCalculations((offset, limit) => api.history(offset, limit))
      if (items.length === 0) { setExportState({ kind: 'error', message: 'There are no calculations to export yet.' }); return }
      if (format === 'csv') downloadFile(exportFilename('csv'), 'text/csv;charset=utf-8', toCsv(items))
      else downloadFile(exportFilename('json'), 'application/json', toJson(items))
      setExportState({ kind: 'done', count: items.length, format })
    } catch (err) {
      setExportState({ kind: 'error', message: err instanceof Error ? err.message : 'Export failed' })
    }
  }

  const busy = exportState.kind === 'busy'

  return <motion.div className="page settings" {...pageMotion}>
    <div className="dash-toolbar">
      <div>
        <p className="eyebrow">Account</p>
        <h2>Your settings</h2>
        <p className="muted">Your account details, your data, and how your footprint is calculated.</p>
      </div>
    </div>

    <motion.div className="set-grid" variants={container} initial="hidden" animate="show">
      <motion.section className="dash-card set-profile" variants={item} aria-labelledby="set-profile-title">
        <div className="set-avatar" aria-hidden="true">{user.email.slice(0, 1).toUpperCase()}</div>
        <div className="set-profile-text">
          <h3 id="set-profile-title">Profile</h3>
          <dl>
            <Row icon={<Mail size={15} />} label="Email address" value={user.email} />
            <Row icon={<CalendarDays size={15} />} label="Member since" value={memberSince} />
          </dl>
        </div>
      </motion.section>

      <motion.section className="dash-card" variants={item} aria-labelledby="set-data-title">
        <CardHead icon={<Download size={16} />} titleId="set-data-title" title="Your data" text="Download every calculation you’ve saved." />
        <div className="set-export">
          <button type="button" className="set-export-option" disabled={busy} onClick={() => { void exportHistory('csv') }}>
            <span className="set-export-icon">{exportState.kind === 'busy' && exportState.format === 'csv' ? <Loader2 size={18} className="button-spinner" /> : <FileSpreadsheet size={18} />}</span>
            <span><strong>Export as CSV</strong><small>One row per calculation · opens in Excel or Sheets</small></span>
          </button>
          <button type="button" className="set-export-option" disabled={busy} onClick={() => { void exportHistory('json') }}>
            <span className="set-export-icon">{exportState.kind === 'busy' && exportState.format === 'json' ? <Loader2 size={18} className="button-spinner" /> : <FileJson size={18} />}</span>
            <span><strong>Export as JSON</strong><small>Full inputs and results, exactly as saved</small></span>
          </button>
        </div>
        <div aria-live="polite">
          {exportState.kind === 'done' && <motion.p key={`${exportState.format}-${exportState.count}`} className="set-status ok" initial={{ opacity: 0, y: 6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 26 }}><Check size={14} /> Exported {exportState.count} {exportState.count === 1 ? 'calculation' : 'calculations'} as {exportState.format.toUpperCase()}.</motion.p>}
          {exportState.kind === 'error' && <motion.p className="set-status error" role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1, x: [0, -5, 5, -2, 2, 0] }} transition={{ duration: 0.4 }}>{exportState.message}</motion.p>}
        </div>
        <p className="set-footnote">The file is created in your browser. Blank cells mean an activity wasn’t provided; 0 means you entered zero.</p>
      </motion.section>

      <AppearanceCard variants={item} />

      <motion.section className="dash-card set-method" variants={item} aria-labelledby="set-method-title">
        <CardHead icon={<Info size={16} />} titleId="set-method-title" title="How your footprint is calculated" text="The scope and sources behind every number." />
        <ul className="set-scope">
          <li><span>Period</span><b>Monthly</b></li>
          <li><span>Gas</span><b>CO₂ only (not CO₂e)</b></li>
          <li><span>Region</span><b>India</b></li>
        </ul>
        <ul className="set-factors">
          {Object.values(FACTORS).map((factor) => <li key={factor.name}>
            <div className="set-factor-top">
              <strong>{factor.name}</strong>
              <span className="pill ok"><Check size={12} /> Verified</span>
            </div>
            <p className="set-factor-value">{factor.value} <span>{factor.unit}</span></p>
            <p className="set-factor-meta">{factor.scope} · {factor.geography}</p>
            <a href={factor.url} target="_blank" rel="noopener noreferrer">{factor.source} <ExternalLink size={12} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          </li>)}
          <li className="pending">
            <div className="set-factor-top">
              <strong>Petrol and diesel</strong>
              <span className="pill pending"><Clock3 size={12} /> Pending</span>
            </div>
            <p className="set-factor-meta">Recorded but not calculated until a verified fuel density is available to convert litres to kilograms.</p>
          </li>
        </ul>
      </motion.section>

      <motion.section className="dash-card" variants={item} aria-labelledby="set-session-title">
        <CardHead icon={<ShieldCheck size={16} />} titleId="set-session-title" title="Session & privacy" text="How your account is kept private." />
        <ul className="set-points">
          <li><MonitorSmartphone size={15} /><span>You’re signed in on this device. Signing out ends this session, and it can’t be resumed without your password.</span></li>
          <li><ShieldCheck size={15} /><span>Your calculations are visible only to you and are used only to produce your own results.</span></li>
        </ul>
        <button type="button" className="button outline danger set-signout" onClick={() => { void onLogout() }}><LogOut size={16} /> Sign out</button>
      </motion.section>
    </motion.div>
  </motion.div>
}

function CardHead({ icon, title, text, titleId }: { icon: ReactNode; title: string; text: string; titleId: string }) {
  return <div className="set-card-head"><span className="set-card-icon">{icon}</span><div><h3 id={titleId}>{title}</h3><p>{text}</p></div></div>
}

function Row({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return <div className="set-row"><dt><span className="set-row-icon">{icon}</span>{label}</dt><dd>{value}</dd></div>
}

const THEME_OPTIONS: { value: ThemePref; label: string; icon: ReactNode }[] = [
  { value: 'light', label: 'Light', icon: <Sun size={16} /> },
  { value: 'dark', label: 'Dark', icon: <Moon size={16} /> },
  { value: 'system', label: 'System', icon: <Monitor size={16} /> },
]

function AppearanceCard({ variants }: { variants: Variants }) {
  const { pref, theme, setPref } = useTheme()
  return <motion.section className="dash-card" variants={variants} aria-labelledby="set-theme-title">
    <CardHead icon={<Palette size={16} />} titleId="set-theme-title" title="Appearance" text="Choose how CarbonWise looks on this device." />
    <div className="set-theme" role="group" aria-label="Theme">
      {THEME_OPTIONS.map((option) => <button type="button" key={option.value} className="set-theme-option" aria-pressed={pref === option.value} onClick={() => setPref(option.value)}>
        {pref === option.value && <motion.span layoutId="set-theme-active" className="set-theme-active" aria-hidden="true" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
        <span className={`set-theme-swatch ${option.value}`} aria-hidden="true">{option.icon}</span>
        <span className="set-theme-label">{option.label}</span>
      </button>)}
    </div>
    <p className="set-footnote">{pref === 'system' ? `Following your device setting — currently ${theme}.` : 'Saved in this browser only.'}</p>
  </motion.section>
}
