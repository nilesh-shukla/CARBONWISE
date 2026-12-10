import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { AnimatePresence } from 'framer-motion'
import { BarChart3, CircleUserRound, Gauge, Leaf, LogOut, Menu, Sparkles, X } from 'lucide-react'
import { api, User, refresh } from './api'
import { Landing } from './Landing'
import { Dashboard } from './Dashboard'
export { Dashboard } from './Dashboard'
import { Calculator } from './Calculator'
export { ResultCard } from './Calculator'
import { History } from './History'
export { History } from './History'
import { Settings } from './Settings'
export { AuthDialog } from './AuthDialog'
import './styles.css';
import './overrides.css'

type View = 'home' | 'dashboard' | 'calculator' | 'history' | 'settings'

export function App() {
  const [user, setUser] = useState<User | null>(null)
  const [view, setView] = useState<View>('home')
  const [booting, setBooting] = useState(true)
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
  const sidebarRef = useRef<HTMLElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const wasMobileOpen = useRef(false)
  const sidebarHidden = isMobile && !mobileOpen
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
    if (isMobile && mobileOpen) sidebarRef.current?.querySelector<HTMLButtonElement>('.nav-item')?.focus()
    else if (isMobile && wasMobileOpen.current) menuButtonRef.current?.focus()
    wasMobileOpen.current = isMobile && mobileOpen
  }, [isMobile, mobileOpen])
  return <div className="app-shell"><aside ref={sidebarRef} id="workspace-sidebar" aria-hidden={sidebarHidden} {...(sidebarHidden ? { inert: '' } : {})} className={mobileOpen ? 'sidebar open' : 'sidebar'}><div className="side-brand"><a className="brand" href="#"><span className="brand-mark"><Leaf size={18} /></span>CARBON<span>WISE</span></a><button className="close mobile-close" aria-label="Close navigation menu" onClick={() => setMobileOpen(false)}><X size={18} /></button></div><p className="nav-label">Workspace</p><Nav icon={<Gauge />} label="Overview" active={view === 'dashboard'} onClick={() => setView('dashboard')} /><Nav icon={<Sparkles />} label="New calculation" active={view === 'calculator'} onClick={() => setView('calculator')} /><Nav icon={<BarChart3 />} label="History" active={view === 'history'} onClick={() => setView('history')} /><p className="nav-label account-label">Account</p><Nav icon={<CircleUserRound />} label="Settings" active={view === 'settings'} onClick={() => setView('settings')} /><button className="logout" onClick={() => { void onLogout() }}><LogOut size={17} /> Sign out</button><div className="side-note"><Leaf size={16} /><span>Small changes become meaningful when you can see them.</span></div></aside><main className="workspace"><header className="app-header"><button ref={menuButtonRef} className="menu-button" aria-label="Open navigation menu" aria-controls="workspace-sidebar" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}><Menu /></button><div><p className="eyebrow">Personal workspace</p><h1>{view === 'dashboard' ? 'Overview' : view === 'calculator' ? 'New calculation' : view === 'history' ? 'Calculation history' : 'Account settings'}</h1></div><div className="user-chip"><span>{user.email.slice(0, 1).toUpperCase()}</span>{user.email}</div></header><div className="content">{logoutError && <div className="error" role="alert">{logoutError}</div>}<AnimatePresence mode="wait">{view === 'dashboard' && <Dashboard key="dash" setView={setView} />}{view === 'calculator' && <Calculator key="calc" setView={setView} />}{view === 'history' && <History key="history" setView={setView} />}{view === 'settings' && <Settings key="settings" user={user} onLogout={onLogout} />}</AnimatePresence></div></main></div>
}
function Nav({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void }) { return <button className={active ? 'nav-item active' : 'nav-item'} onClick={onClick}>{icon}<span>{label}</span>{active && <span className="active-dot" />}</button> }
const rootElement = document.getElementById('root')
if (rootElement) createRoot(rootElement).render(<React.StrictMode><App /></React.StrictMode>)
