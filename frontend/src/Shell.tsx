import { forwardRef, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BarChart3, Calculator, CalendarDays, ChevronDown, CircleUserRound, Gauge, Globe2, Leaf, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen, Settings as SettingsIcon, Sparkles, Sun, X, type LucideIcon } from 'lucide-react'
import type { User } from './api'
import { useTheme } from './theme'
import './shell.css'

export type WorkspaceView = 'dashboard' | 'calculator' | 'history' | 'settings'

const NAV: { section: string; items: { view: WorkspaceView; label: string; icon: LucideIcon }[] }[] = [
  { section: 'Workspace', items: [
    { view: 'dashboard', label: 'Overview', icon: Gauge },
    { view: 'calculator', label: 'New calculation', icon: Sparkles },
    { view: 'history', label: 'History', icon: BarChart3 },
  ] },
  { section: 'Account', items: [{ view: 'settings', label: 'Settings', icon: CircleUserRound }] },
]

const PAGE: Record<WorkspaceView, { title: string; icon: LucideIcon; context: () => string }> = {
  dashboard: { title: 'Overview', icon: Gauge, context: greeting },
  calculator: { title: 'New calculation', icon: Sparkles, context: () => 'Monthly household activity · India' },
  history: { title: 'Calculation history', icon: BarChart3, context: () => 'Private to your account' },
  settings: { title: 'Account settings', icon: CircleUserRound, context: () => 'Profile, data and methodology' },
}

function greeting(): string {
  const hour = new Date().getHours()
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
}

/* ───────────── Sidebar ───────────── */

const PREF_KEY = 'carbonwise.sidebar'

/** Saved preference, else collapsed on narrower desktops. */
export function initialCollapsed(): boolean {
  try {
    const saved = window.localStorage.getItem(PREF_KEY)
    if (saved === 'collapsed') return true
    if (saved === 'expanded') return false
  } catch { /* storage unavailable */ }
  return typeof window !== 'undefined' && window.innerWidth > 0 && window.innerWidth < 1100
}

export function saveCollapsed(collapsed: boolean) {
  try { window.localStorage.setItem(PREF_KEY, collapsed ? 'collapsed' : 'expanded') } catch { /* storage unavailable */ }
}

type SidebarProps = {
  view: string
  setView: (view: WorkspaceView) => void
  onLogout: () => Promise<void>
  collapsed: boolean
  onToggleCollapsed: () => void
  hidden: boolean
  mobileOpen: boolean
  onClose: () => void
}

export const Sidebar = forwardRef<HTMLElement, SidebarProps>(function Sidebar({ view, setView, onLogout, collapsed, onToggleCollapsed, hidden, mobileOpen, onClose }, ref) {
  const className = ['sb', collapsed ? 'collapsed' : '', mobileOpen ? 'open' : ''].filter(Boolean).join(' ')
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose
  return <aside ref={ref} id="workspace-sidebar" aria-label="Sidebar" aria-hidden={hidden} {...(hidden ? { inert: '' } : {})} className={className}>
    <div className="sb-brand">
      <span className="sb-mark" aria-hidden="true"><Leaf size={16} /></span>
      <span className="sb-word">Carbon<b>Wise</b></span>
      <button type="button" className="sb-close" aria-label="Close navigation menu" onClick={onClose}><X size={18} /></button>
    </div>

    <nav className="sb-nav" aria-label="Main">
      {NAV.map((group, index) => <div key={group.section} className="sb-group">
        {index > 0 && <hr className="sb-divider" />}
        {group.items.map(({ view: target, label, icon: Icon }) => {
          const active = view === target
          return <button type="button" key={target} className={active ? 'sb-item active' : 'sb-item'} aria-current={active ? 'page' : undefined} onClick={() => setView(target)}>
            {active && <motion.span layoutId="sb-active" className="sb-active-bg" aria-hidden="true" transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
            <Icon aria-hidden="true" /><span className="sb-text">{label}</span>
          </button>
        })}
      </div>)}
    </nav>

    <div className="sb-foot">
      <button type="button" className="sb-item sb-logout" onClick={() => { void onLogout() }}><LogOut aria-hidden="true" /><span className="sb-text">Sign out</span></button>
      <button type="button" className="sb-item sb-toggle" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} onClick={onToggleCollapsed}><ToggleIcon aria-hidden="true" /><span className="sb-text">{collapsed ? 'Expand' : 'Collapse'}</span></button>
    </div>
  </aside>
})

/* ───────────── Mobile tab bar ───────────── */

const TABS: { view: WorkspaceView; label: string; icon: LucideIcon }[] = [
  { view: 'dashboard', label: 'Overview', icon: Gauge },
  { view: 'calculator', label: 'New', icon: Calculator },
  { view: 'history', label: 'History', icon: BarChart3 },
  { view: 'settings', label: 'Settings', icon: CircleUserRound },
]

/** Thumb-reachable navigation on phones; the drawer stays available from the header.
    The current page is shown by its icon popping up (no highlight box). */
export function MobileTabBar({ view, setView }: { view: WorkspaceView; setView: (view: WorkspaceView) => void }) {
  return <nav className="tabbar" aria-label="Quick navigation">
    {TABS.map(({ view: target, label, icon: Icon }) => {
      const active = view === target
      return <button type="button" key={target} className={`tabbar-item${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => setView(target)}>
        <motion.span className="tabbar-icon" initial={false} animate={active ? { y: -6, scale: 1.2 } : { y: 0, scale: 1 }} whileTap={{ scale: active ? 1.08 : 0.88 }}
          transition={{ type: 'spring', stiffness: 520, damping: 15 }}>
          <Icon aria-hidden="true" />
        </motion.span>
        <span className="tabbar-label">{label}</span>
      </button>
    })}
  </nav>
}

/* ───────────── Theme toggle ───────────── */

export function ThemeToggle() {
  const { theme, setPref } = useTheme()
  const dark = theme === 'dark'
  const Icon = dark ? Sun : Moon
  return <button type="button" className="hd-theme" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} title={dark ? 'Light theme' : 'Dark theme'} onClick={() => setPref(dark ? 'light' : 'dark')}>
    <AnimatePresence mode="wait" initial={false}>
      <motion.span key={theme} className="hd-theme-icon" initial={{ rotate: -90, scale: 0.4, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} exit={{ rotate: 90, scale: 0.4, opacity: 0 }} transition={{ duration: 0.2 }}><Icon size={17} aria-hidden="true" /></motion.span>
    </AnimatePresence>
  </button>
}

/* ───────────── Header ───────────── */

type HeaderProps = {
  view: WorkspaceView
  user: User
  mobileOpen: boolean
  onOpenMenu: () => void
  menuButtonRef: RefObject<HTMLButtonElement>
  onSettings: () => void
  onLogout: () => Promise<void>
}

export function AppHeader({ view, user, mobileOpen, onOpenMenu, menuButtonRef, onSettings, onLogout }: HeaderProps) {
  const page = PAGE[view]
  const Icon = page.icon
  const today = new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
  return <header className="hd">
    <button ref={menuButtonRef} type="button" className="hd-menu" aria-label="Open navigation menu" aria-controls="workspace-sidebar" aria-expanded={mobileOpen} onClick={onOpenMenu}><Menu size={20} /></button>
    <div className="hd-title">
      <motion.span key={`icon-${view}`} className="hd-icon" aria-hidden="true" initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 22 }}><Icon size={20} /></motion.span>
      <motion.div key={`title-${view}`} className="hd-title-text" initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
        <p className="hd-context">{page.context()}</p>
        <h1>{page.title}</h1>
      </motion.div>
    </div>
    <div className="hd-right">
      <span className="hd-chip hd-date"><CalendarDays size={14} aria-hidden="true" />{today}</span>
      <span className="hd-chip hd-scope" title="Footprints are monthly, CO₂ only, using Indian grid data"><Globe2 size={14} aria-hidden="true" />CO₂ · Monthly · India</span>
      <ThemeToggle />
      <UserMenu user={user} onSettings={onSettings} onLogout={onLogout} />
    </div>
  </header>
}

function UserMenu({ user, onSettings, onLogout }: { user: User; onSettings: () => void; onLogout: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const initial = user.email.slice(0, 1).toUpperCase()

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Node
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  function onMenuKeyDown(event: ReactKeyboardEvent) {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    const index = items.indexOf(document.activeElement as HTMLElement)
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); buttonRef.current?.focus() }
    else if (event.key === 'ArrowDown') { event.preventDefault(); items[(index + 1) % items.length]?.focus() }
    else if (event.key === 'ArrowUp') { event.preventDefault(); items[(index - 1 + items.length) % items.length]?.focus() }
    else if (event.key === 'Tab') setOpen(false)
  }

  return <div className="hd-user">
    <button ref={buttonRef} type="button" className="hd-user-btn" aria-label="Account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <span className="hd-avatar" aria-hidden="true">{initial}</span>
      <span className="hd-user-email">{user.email}</span>
      <ChevronDown size={15} className="hd-caret" aria-hidden="true" />
    </button>
    <AnimatePresence>
      {open && <motion.div ref={menuRef} className="hd-pop" role="menu" aria-label="Account" onKeyDown={onMenuKeyDown}
        initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.15 }}>
        <div className="hd-pop-head">
          <span className="hd-avatar large" aria-hidden="true">{initial}</span>
          <div><span>Signed in as</span><strong>{user.email}</strong></div>
        </div>
        <button type="button" role="menuitem" onClick={() => { setOpen(false); onSettings() }}><SettingsIcon size={16} aria-hidden="true" /> Account settings</button>
        <button type="button" role="menuitem" className="danger" onClick={() => { setOpen(false); void onLogout() }}><LogOut size={16} aria-hidden="true" /> Sign out</button>
      </motion.div>}
    </AnimatePresence>
  </div>
}
