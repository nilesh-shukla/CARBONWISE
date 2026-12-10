import React, { CSSProperties, PointerEvent, useRef, useState } from 'react'
import { ArrowDown, ArrowRight, BarChart3, BookOpen, Calculator, Check, ClipboardList, Clock, ExternalLink, Flame, Fuel, Gauge, Leaf, PieChart, ShieldCheck, Sparkles, Zap } from 'lucide-react'
import { User } from './api'
import { AuthDialog } from './AuthDialog'
import { ThemeToggle } from './Shell'
import { finePointer, motionAllowed, useCountUp, useInView, useReveal, useScrollSpy } from './landingMotion'

// Display copy only. The values must match backend/data/emission_factors/factors.yaml,
// which the calculator uses as its single source of truth. Update both together.
export const FACTORS = {
  electricity: {
    name: 'Grid electricity',
    value: 0.716,
    unit: 'kgCO₂ per kWh',
    scope: 'Scope 2 · indirect',
    geography: 'India · FY 2022–23',
    source: 'Central Electricity Authority, CO₂ Baseline Database v20.0 (Table S-1)',
    url: 'https://cea.nic.in/cdm-co2-baseline-database/?lang=en',
    note: 'National grid weighted average including renewables, at the generation busbar.',
  },
  lpg: {
    name: 'LPG (cooking & heating)',
    value: 2.98463,
    unit: 'kgCO₂ per kg',
    scope: 'Scope 1 · direct',
    geography: 'IPCC global default · 2006',
    source: '2006 IPCC Guidelines, Vol. 2 (Energy), Tables 1.2 and 2.5',
    url: 'https://www.ipcc-nggip.iges.or.jp/public/2006gl/vol2.html',
    note: 'Net calorific value × residential CO₂ factor, assuming complete combustion.',
  },
} as const

// Example household used in the hero preview, computed with the factors above.
const EXAMPLE = { kwh: 150, lpgKg: 14.2 }
const exampleElectricity = EXAMPLE.kwh * FACTORS.electricity.value
const exampleLpg = EXAMPLE.lpgKg * FACTORS.lpg.value
const exampleTotal = exampleElectricity + exampleLpg

const steps = [
  { icon: <ClipboardList />, title: 'Add what you know', text: 'Enter last month’s electricity units and LPG use. Leave anything you don’t know blank. We never guess it.' },
  { icon: <Calculator />, title: 'We apply cited factors', text: 'Each activity is multiplied by a published, versioned emission factor. No hidden models, no estimates for missing data.' },
  { icon: <PieChart />, title: 'See your breakdown', text: 'Get a monthly CO₂ total split by source and scope, with the sources and assumptions behind every number.' },
]

const coverage = [
  { icon: <Zap />, name: 'Grid electricity', unit: 'kWh / month', status: 'ok' as const, detail: 'Calculated with the CEA national grid factor.' },
  { icon: <Flame />, name: 'LPG', unit: 'kg / month', status: 'ok' as const, detail: 'Calculated with the IPCC stationary-combustion default.' },
  { icon: <Fuel />, name: 'Petrol', unit: 'litres / month', status: 'pending' as const, detail: 'Accepted, but not yet calculated. See why below.' },
  { icon: <Fuel />, name: 'Diesel', unit: 'litres / month', status: 'pending' as const, detail: 'Accepted, but not yet calculated. See why below.' },
]

const faqs = [
  { q: 'Do I need to know every number?', a: 'No. Fill in only what you know. Blank fields are left out, never estimated, and the result states exactly which activities it covers.' },
  { q: 'Why CO₂ and not CO₂e?', a: 'The factors we use cover carbon dioxide only. Methane and nitrous oxide from combustion are not included yet, so results are labelled CO₂ rather than CO₂-equivalent.' },
  { q: 'Why aren’t petrol and diesel calculated?', a: 'The published IPCC defaults are per kilogram of fuel, but people buy fuel by the litre. Converting needs a fuel density from a verified source, which we have not confirmed yet. Until then, petrol and diesel are recorded but marked “not calculated”, not given an invented number.' },
  { q: 'What happens to my data?', a: 'Your inputs and results are saved to your account so you can track your history. Only you can see them. Passwords are stored as salted argon2id hashes, never in plain text.' },
  { q: 'Is this an official carbon footprint?', a: 'No. CARBONWISE is an academic project. It estimates emissions for the activities you supply. It is not a complete household footprint or a certified assessment.' },
]

const NAV = [
  { id: 'how-it-works', label: 'How it works' },
  { id: 'measure', label: 'What we measure' },
  { id: 'method', label: 'Methodology' },
  { id: 'faq', label: 'FAQ' },
] as const
const SPY_IDS = ['top', ...NAV.map((n) => n.id)] as const

/** Stagger index for scroll-reveal; read by the CSS as a delay multiplier. */
const stagger = (i: number) => ({ '--i': i } as CSSProperties)

function fmt(n: number, digits = 1) { return n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits }) }

export function Landing({ onAuth }: { onAuth: (u: User) => void }) {
  const [auth, setAuth] = useState<'login' | 'register' | null>(null)
  const [motion] = useState(motionAllowed)
  const rootRef = useRef<HTMLElement>(null)
  useReveal(rootRef, motion)
  const { scrolled, active } = useScrollSpy(rootRef, SPY_IDS)
  const register = () => setAuth('register')
  return (
    <main className="landing" ref={rootRef}>
      <header className={scrolled ? 'site-header scrolled' : 'site-header'}>
        <div className="public-nav">
          <a className="brand" href="#top" aria-label="CARBONWISE home"><span className="brand-mark"><Leaf size={18} /></span><span className="brand-word">CARBON<span>WISE</span></span></a>
          <nav aria-label="Main">
            {NAV.map((n) => <a key={n.id} href={`#${n.id}`} className={active === n.id ? 'active' : undefined} aria-current={active === n.id ? 'location' : undefined}>{n.label}</a>)}
            <div className="nav-actions">
              <ThemeToggle />
              <button className="button ghost" onClick={() => setAuth('login')}>Sign in</button>
              <button className="button dark" onClick={register}>Get started <ArrowRight size={16} /></button>
            </div>
          </nav>
        </div>
        <div className="scroll-progress" aria-hidden="true" />
      </header>

      <section className="hero" id="top">
        <div className="hero-glow" aria-hidden="true"><span /><span /><span /></div>
        <div className="hero-copy">
          <p className="eyebrow"><Sparkles size={15} /> Household carbon footprint · India</p>
          <h1>Know your footprint.<br /><em>Change what matters.</em></h1>
          <p className="hero-text">A clear, evidence-led way to understand the emissions behind everyday household consumption in India.</p>
          <div className="hero-actions">
            <button className="button dark large" onClick={register}>Calculate my footprint <ArrowRight size={18} /></button>
            <a className="learn" href="#how-it-works"><ArrowDown size={15} /> How it works</a>
          </div>
          <div className="trust"><ShieldCheck size={17} /><span>Cited emission factors</span><span className="dot" /><span>Private to your account</span><span className="dot" /><span>Free</span></div>
        </div>
        <Preview motion={motion} />
      </section>

      <section className="feature-strip" aria-label="Why CARBONWISE">
        <Feature i={0} icon={<Gauge />} title="Personal, not generic" text="Your actual monthly activity, translated into a useful baseline." />
        <Feature i={1} icon={<BarChart3 />} title="See the drivers" text="Understand which supplied categories contribute most." />
        <Feature i={2} icon={<ShieldCheck />} title="Honest by default" text="Missing inputs stay missing. No invented precision." />
      </section>

      <section className="landing-section" id="how-it-works" aria-labelledby="how-title">
        <div className="section-head" data-reveal><p className="eyebrow">How it works</p><h2 id="how-title">Three steps, about two minutes.</h2></div>
        <ol className="steps">
          {steps.map((s, i) => <li key={s.title} className="step" data-reveal style={stagger(i)}><div className="step-top"><span className="feature-icon">{s.icon}</span><span className="step-num">0{i + 1}</span></div><h3>{s.title}</h3><p>{s.text}</p></li>)}
        </ol>
      </section>

      <section className="landing-section" id="measure" aria-labelledby="measure-title">
        <div className="section-head" data-reveal><p className="eyebrow">What we measure</p><h2 id="measure-title">Clear about what’s covered, and what isn’t yet.</h2><p className="section-lead">Every result lists which activities were calculated, which were left out, and why.</p></div>
        <ul className="coverage-grid">
          {coverage.map((c, i) => <li key={c.name} className="coverage-item" data-reveal style={stagger(i)}><div className="coverage-top"><span className="feature-icon">{c.icon}</span><span className={`pill ${c.status}`}>{c.status === 'ok' ? <><Check size={12} aria-hidden="true" /> Calculated</> : <><Clock size={12} aria-hidden="true" /> Not yet calculated</>}</span></div><h3>{c.name}</h3><p className="unit">{c.unit}</p><p>{c.detail}</p></li>)}
        </ul>
      </section>

      <section className="landing-section" id="method" aria-labelledby="method-title">
        <div className="section-head" data-reveal><p className="eyebrow">Methodology</p><h2 id="method-title">Useful clarity, without the black box.</h2><p className="section-lead">CARBONWISE applies versioned emission factors to the activities you provide. These are the exact factors behind every result.</p></div>
        <div className="factor-grid">
          {Object.values(FACTORS).map((f, i) => <FactorCard key={f.name} factor={f} index={i} motion={motion} />)}
        </div>
        <p className="method-foot" data-reveal><BookOpen size={15} aria-hidden="true" /> Results are monthly and cover CO₂ only. The total includes only the activities you supply, so it is not a full household footprint.</p>
      </section>

      <section className="landing-section narrow" id="faq" aria-labelledby="faq-title">
        <div className="section-head" data-reveal><p className="eyebrow">FAQ</p><h2 id="faq-title">Questions, answered plainly.</h2></div>
        <div className="faq">
          {faqs.map((f, i) => <details key={f.q} data-reveal style={stagger(i)}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </div>
      </section>

      <section className="cta-band" aria-labelledby="cta-title" data-reveal>
        <div><h2 id="cta-title">Start with one number.</h2><p>Your last electricity bill is enough for a first baseline.</p></div>
        <button className="button light large" onClick={register}>Calculate my footprint <ArrowRight size={18} /></button>
      </section>

      <footer className="site-footer">
        <div className="footer-brand">
          <a className="brand" href="#top"><span className="brand-mark"><Leaf size={18} /></span><span className="brand-word">CARBON<span>WISE</span></span></a>
          <p>An academic project: a data-driven estimation model for personalised household carbon footprints in India.</p>
        </div>
        <nav aria-label="Footer">
          {NAV.map((n) => <a key={n.id} href={`#${n.id}`}>{n.label}</a>)}
        </nav>
        <p className="footer-note">© {new Date().getFullYear()} CARBONWISE. Estimates cover supplied activities only and are not a certified footprint assessment.</p>
      </footer>

      {auth && <AuthDialog mode={auth} onClose={() => setAuth(null)} onSuccess={onAuth} />}
    </main>
  )
}

function Preview({ motion }: { motion: boolean }) {
  const cardRef = useRef<HTMLDivElement>(null)
  const inView = useInView(cardRef, motion)
  const total = useCountUp(exampleTotal, inView, motion)
  const [tiltable] = useState(() => motion && finePointer())
  const elecShare = (exampleElectricity / exampleTotal) * 100
  function tilt(e: PointerEvent<HTMLDivElement>) {
    if (!tiltable) return
    const r = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - r.left) / r.width - 0.5
    const y = (e.clientY - r.top) / r.height - 0.5
    e.currentTarget.style.setProperty('--ry', `${(x * 8).toFixed(2)}deg`)
    e.currentTarget.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`)
    e.currentTarget.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`)
    e.currentTarget.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`)
  }
  function resetTilt(e: PointerEvent<HTMLDivElement>) {
    for (const v of ['--rx', '--ry', '--gx', '--gy']) e.currentTarget.style.removeProperty(v)
  }
  return (
    <div className="preview-wrap">
      <div ref={cardRef} className={`preview-card${inView ? ' in-view' : ''}${tiltable ? ' tiltable' : ''}`} role="figure" aria-label="Example result for a household using 150 kWh of electricity and 14.2 kg of LPG in a month" onPointerMove={tilt} onPointerLeave={resetTilt}>
        <div className="preview-top"><span>Example household · one month</span><span className="sample-badge">EXAMPLE</span></div>
        <div className="preview-total">
          <span>Monthly footprint</span>
          <strong>{fmt(total)} <small>kgCO₂</small></strong>
          <span className="preview-inputs">From {EXAMPLE.kwh} kWh electricity and {EXAMPLE.lpgKg} kg LPG</span>
        </div>
        <div className="preview-bars">
          <PreviewBar label="Electricity" tone="electricity" value={exampleElectricity} share={elecShare} />
          <PreviewBar label="LPG" tone="lpg" value={exampleLpg} share={100 - elecShare} />
          <div className="preview-row muted-row"><span><i className="legend pending" /> Petrol</span><span>Not calculated · factor under verification</span></div>
        </div>
        <div className="preview-foot"><span>Same factors as the app</span><span>CO₂ only · India</span></div>
      </div>
    </div>
  )
}

type Factor = (typeof FACTORS)[keyof typeof FACTORS]

function FactorCard({ factor: f, index, motion }: { factor: Factor; index: number; motion: boolean }) {
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, motion)
  const decimals = String(f.value).split('.')[1]?.length ?? 0
  const value = useCountUp(f.value, inView, motion, 1400)
  return (
    <article ref={ref} className="factor-card" data-reveal style={stagger(index)}>
      <p className="factor-name">{f.name}</p>
      <p className="factor-value"><span className="factor-number" aria-hidden="true">{value.toFixed(decimals)}</span><span className="sr-only">{f.value}</span><span>{f.unit}</span></p>
      <dl>
        <div><dt>Boundary</dt><dd>{f.scope}</dd></div>
        <div><dt>Applies to</dt><dd>{f.geography}</dd></div>
        <div><dt>Source</dt><dd><a href={f.url} target="_blank" rel="noopener noreferrer">{f.source} <ExternalLink size={12} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a></dd></div>
      </dl>
      <p className="factor-note">{f.note}</p>
    </article>
  )
}

function PreviewBar({ label, tone, value, share }: { label: string; tone: 'electricity' | 'lpg'; value: number; share: number }) {
  return (
    <div className="preview-bar">
      <div className="preview-row"><span><i className={`legend ${tone}`} /> {label}</span><span><b>{fmt(value)} kg</b> · {Math.round(share)}%</span></div>
      <div className="bar"><i className={tone} style={{ width: `${share}%` }} /></div>
    </div>
  )
}

function Feature({ i, icon, title, text }: { i: number; icon: React.ReactNode; title: string; text: string }) { return <div className="feature" data-reveal style={stagger(i)}><div className="feature-icon">{icon}</div><h3>{title}</h3><p>{text}</p></div> }
