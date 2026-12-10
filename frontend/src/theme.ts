import { useLayoutEffect, useSyncExternalStore } from 'react'

/** The user's choice; 'system' follows the OS setting. Stored only on this device. */
export type ThemePref = 'light' | 'dark' | 'system'
export type Theme = 'light' | 'dark'

const KEY = 'carbonwise.theme'
const listeners = new Set<() => void>()

function readPref(): ThemePref {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved
  } catch { /* storage unavailable */ }
  return 'system'
}

let pref: ThemePref = typeof window === 'undefined' ? 'system' : readPref()

function systemDark() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches === true
}

export function resolveTheme(value: ThemePref): Theme {
  return value === 'system' ? (systemDark() ? 'dark' : 'light') : value
}

export function setThemePref(next: ThemePref) {
  pref = next
  try { localStorage.setItem(KEY, next) } catch { /* storage unavailable */ }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const media = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-color-scheme: dark)') : undefined
  media?.addEventListener?.('change', listener)
  return () => { listeners.delete(listener); media?.removeEventListener?.('change', listener) }
}

/** Current preference and the theme it resolves to. */
export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => pref, () => 'system' as ThemePref)
  // Re-render on OS changes too: the snapshot above only changes when pref does.
  const dark = useSyncExternalStore(subscribe, systemDark, () => false)
  const theme: Theme = current === 'system' ? (dark ? 'dark' : 'light') : current
  return { pref: current, theme, setPref: setThemePref }
}

/** Applies the theme to <html> while the workspace is mounted; the public landing page stays light. */
export function useApplyTheme(theme: Theme) {
  // Layout effect so a dark page never flashes light on first paint.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = theme
    root.style.colorScheme = theme
    return () => { delete root.dataset.theme; root.style.colorScheme = '' }
  }, [theme])
}
