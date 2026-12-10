import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Loader2 } from 'lucide-react'
import './confirm.css'

type Props = {
  title: string
  description: ReactNode
  icon?: ReactNode
  confirmLabel: string
  busyLabel?: string
  cancelLabel?: string
  tone?: 'danger' | 'default'
  onConfirm: () => Promise<void> | void
  onCancel: () => void
}

/** Modal confirmation. Focus starts on Cancel (the safe choice), Tab is trapped,
 *  Escape or a backdrop click cancels, and focus returns to the trigger on close. */
export function ConfirmDialog({ title, description, icon, confirmLabel, busyLabel, cancelLabel = 'Cancel', tone = 'default', onConfirm, onCancel }: Props) {
  const [busy, setBusy] = useState(false)
  const reduce = useReducedMotion()
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const returnFocusRef = useRef<HTMLElement | null>(typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null)

  useEffect(() => {
    cancelRef.current?.focus()
    const returnTo = returnFocusRef.current
    return () => { if (returnTo?.isConnected) returnTo.focus() }
  }, [])

  function cancel() { if (!busy) onCancel() }

  async function confirm() {
    setBusy(true)
    try { await onConfirm() } finally { setBusy(false) }
  }

  function onKeyDown(event: ReactKeyboardEvent) {
    if (event.key === 'Escape') { event.preventDefault(); cancel(); return }
    if (event.key !== 'Tab') return
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled])') ?? [])
    if (focusable.length === 0) { event.preventDefault(); return }
    const first = focusable[0]
    const last = focusable[focusable.length - 1]
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }

  return createPortal(
    <motion.div className="cd-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) cancel() }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduce ? 0 : 0.15 }}>
      <motion.div ref={dialogRef} className={`cd-dialog ${tone}`} role="alertdialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} onKeyDown={onKeyDown}
        initial={reduce ? false : { opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={reduce ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.98 }} transition={{ duration: 0.16, ease: 'easeOut' }}>
        {icon && <span className="cd-icon" aria-hidden="true">{icon}</span>}
        <h2 id={titleId}>{title}</h2>
        <div id={descriptionId} className="cd-description">{description}</div>
        <div className="cd-actions">
          <button ref={cancelRef} type="button" className="button outline" disabled={busy} onClick={cancel}>{cancelLabel}</button>
          <button type="button" className={`button cd-confirm ${tone}`} disabled={busy} onClick={() => { void confirm() }}>
            {busy ? <><Loader2 size={15} className="button-spinner" aria-hidden="true" /> {busyLabel ?? confirmLabel}</> : confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>,
    document.body,
  )
}
