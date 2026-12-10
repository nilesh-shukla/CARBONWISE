import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Leaf, Loader2, X } from 'lucide-react'
import { api, User } from './api'
import { passwordMeetsPolicy, passwordRules } from './password'

export function AuthDialog({ mode: initialMode, onClose, onSuccess }: { mode: 'login' | 'register'; onClose: () => void; onSuccess: (u: User) => void }) {
  const [mode, setMode] = useState(initialMode)
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null
    emailRef.current?.focus()
    return () => {
      previouslyFocused?.focus()
    }
  }, [])
  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('*')).filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getAttribute('aria-hidden') !== 'true')
    if (!focusable.length) {
      event.preventDefault()
      dialog.focus()
      return
    }
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault()
      first.focus()
    }
  }
  // Lets a returning user who opened "Get started" sign in instead (and vice versa) without leaving the dialog.
  function switchMode(next: 'login' | 'register') { setMode(next); setError(''); setPassword(''); emailRef.current?.focus() }
  async function submit(e: React.FormEvent) { e.preventDefault(); setError(''); if (mode === 'register' && !passwordMeetsPolicy(password)) { setError('Choose a password that meets every requirement below.'); return } setBusy(true); try { const u = mode === 'login' ? await api.login(email, password) : await api.register(email, password); onSuccess(u) } catch (err) { setError(err instanceof Error ? err.message : 'Unable to continue') } finally { setBusy(false) } }
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><motion.div ref={dialogRef} onKeyDown={handleKeyDown} className="modal" role="dialog" aria-modal="true" aria-labelledby="auth-dialog-title" aria-describedby="auth-dialog-description" tabIndex={-1} initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}><button className="close" aria-label={mode === 'login' ? 'Close sign in dialog' : 'Close account creation dialog'} onClick={onClose}><X size={18} /></button><span className="brand-mark"><Leaf size={18} /></span><h2 id="auth-dialog-title">{mode === 'login' ? 'Welcome back' : 'Start with your baseline'}</h2><p id="auth-dialog-description" className="muted">{mode === 'login' ? 'Sign in to continue to your workspace.' : 'Create a private workspace for your household data.'}</p><form onSubmit={submit}><label>Email address<input ref={emailRef} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label><label>Password<input type="password" required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} aria-describedby={mode === 'register' ? 'password-requirements' : undefined} value={password} onChange={(e) => setPassword(e.target.value)} /></label>{mode === 'register' && <ul id="password-requirements" className="password-rules" aria-label="Password requirements">{passwordRules.map((rule) => { const met = rule.test(password); return <li key={rule.id} className={met ? 'met' : ''}>{met ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}<span>{rule.label}</span><span className="sr-only">{met ? ' (met)' : ' (not met)'}</span></li> })}</ul>}{error && <div className="error" role="alert">{error}</div>}<button className="button dark full" disabled={busy}>{busy ? <><Loader2 size={16} className="button-spinner" /> Working…</> : mode === 'login' ? 'Sign in' : 'Create account'} <ArrowRight size={16} /></button></form><p className="auth-switch">{mode === 'login' ? <>New to CarbonWise? <button type="button" className="auth-switch-btn" onClick={() => switchMode('register')}>Create an account</button></> : <>Already have an account? <button type="button" className="auth-switch-btn" onClick={() => switchMode('login')}>Sign in</button></>}</p></motion.div></div>
}
