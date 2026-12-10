import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { Leaf, LogOut } from 'lucide-react'
import { api, User, refresh } from './api'
import { Landing } from './Landing'
import { Dashboard } from './Dashboard'
export { Dashboard } from './Dashboard'
import { Calculator } from './Calculator'
export { ResultCard } from './Calculator'
import { History } from './History'
export { History } from './History'
import { Settings } from './Settings'
import { ConfirmDialog } from './ConfirmDialog'
import { AppHeader, MobileTabBar, Sidebar, initialCollapsed, saveCollapsed, type WorkspaceView } from './Shell'
import { useApplyTheme, useTheme } from './theme'
export { AuthDialog } from './AuthDialog'
import './styles.css';
import './overrides.css'
import './dark.css'

type View = 'home' | 'dashboard' | 'calculator' | 'history' | 'settings'

export function App() {
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>('home')
  const [booting, setBooting] = useState(true)
  // Theme applies everywhere: splash, landing, sign-in dialog and workspace.
  const { theme } = useTheme()
  useApplyTheme(theme)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  useEffect(() => {
    let active = true
    async function restoreSession() {
      try {
        if (await refresh()) {
          const restoredUser = await api.me()
          if (active) {
            setUser(restoredUser)
            setView('dashboard')
          }
        }
      } catch {
        // An expired or unavailable session leaves the user on the public landing page.
      } finally {
        if (active) setBooting(false)
      }
    }
    void restoreSession()
    return () => { active = false }
  }, [])
  async function logout() {
    setLogoutError('')
    try {
      await api.logout()
      setUser(null)
      setView('home')
    } catch {
      setLogoutError('The server did not confirm sign-out. Your workspace remains open; please retry.')
    }
  }
  if (booting) return (
    <div className="splash">
      <div className="splash-icon-wrap"><Leaf size={32} className="splash-spinner" /></div>
      <span>Loading your workspace…</span>
    </div>
  )
  return <>{user ? <Workspace user={user} view={view} setView={(v) => { setView(v); setMobileOpen(false) }} onLogout={logout} logoutError={logoutError} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} /> : <Landing onAuth={(u) => { setUser(u); setView('dashboard') }} />}</>
}


export function Workspace({ user, view, setView, onLogout, logoutError, mobileOpen, setMobileOpen }: { user: User; view: View; setView: (v: View) => void; onLogout: () => Promise<void>; logoutError: string; mobileOpen: boolean; setMobileOpen: (v: boolean) => void }) {
  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 800px)').matches === true)
  const [collapsed, setCollapsed] = useState(initialCollapsed)
  const [confirmingLogout, setConfirmingLogout] = useState(false)
  // Every sign-out entry point asks first; only the dialog calls onLogout.
  const requestLogout = async () => { setMobileOpen(false); setConfirmingLogout(true) }
  const sidebarRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const wasMobileOpen = useRef(false)
  const sidebarHidden = isMobile && !mobileOpen
  const page: WorkspaceView = view === 'home' ? 'dashboard' : view
  useEffect(() => {
    if (!window.matchMedia) return
    const media = window.matchMedia('(max-width: 800px)')
    function updateLayout() {
      setIsMobile(media.matches)
      if (!media.matches) setMobileOpen(false)
    }
    media.addEventListener('change', updateLayout)
    return () => media.removeEventListener('change', updateLayout)
  }, [setMobileOpen])
  useEffect(() => {
    if (isMobile && mobileOpen) sidebarRef.current?.querySelector<HTMLButtonElement>('.sb-item')?.focus()
    else if (isMobile && wasMobileOpen.current) menuButtonRef.current?.focus()
    wasMobileOpen.current = isMobile && mobileOpen
  }, [isMobile, mobileOpen])
  useEffect(() => {
    if (!(isMobile && mobileOpen)) return
    function onKey(event: KeyboardEvent) { if (event.key === 'Escape') setMobileOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isMobile, mobileOpen, setMobileOpen])
  function toggleCollapsed() {
    setCollapsed((value) => { saveCollapsed(!value); return !value })
  }
  return <MotionConfig reducedMotion="user"><div className={isMobile ? 'app-shell has-tabbar' : 'app-shell'}>
    <Sidebar ref={sidebarRef} view={page} setView={setView} onLogout={requestLogout} collapsed={collapsed && !isMobile} onToggleCollapsed={toggleCollapsed} hidden={sidebarHidden} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
    {isMobile && mobileOpen && <div className="sb-backdrop" aria-hidden="true" onClick={() => setMobileOpen(false)} />}
    <main className="workspace">
      <AppHeader view={page} user={user} mobileOpen={mobileOpen} onOpenMenu={() => setMobileOpen(true)} menuButtonRef={menuButtonRef} onSettings={() => setView('settings')} onLogout={requestLogout} />
      <div className="content">{logoutError && <div className="error" role="alert">{logoutError}</div>}<AnimatePresence mode="wait">{view === 'dashboard' && <Dashboard key="dash" setView={setView} />}{view === 'calculator' && <Calculator key="calc" setView={setView} />}{view === 'history' && <History key="history" setView={setView} />}{view === 'settings' && <Settings key="settings" user={user} onLogout={requestLogout} />}</AnimatePresence></div>
    </main>
    {isMobile && !mobileOpen && <MobileTabBar view={page} setView={setView} />}
    <AnimatePresence>
      {confirmingLogout && <ConfirmDialog key="logout" tone="danger" icon={<LogOut size={22} />} title="Sign out of CarbonWise?"
        description={<p>You’ll need to sign in again to see your workspace. Your saved calculations stay in your account.</p>}
        confirmLabel="Sign out" busyLabel="Signing out…"
        onCancel={() => setConfirmingLogout(false)}
        onConfirm={async () => { await onLogout(); setConfirmingLogout(false) }} />}
    </AnimatePresence>
  </div></MotionConfig>
}

const rootElement = document.getElementById('root')
if (rootElement) createRoot(rootElement).render(<React.StrictMode><App /></React.StrictMode>)
