import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AppHeader } from './Shell'
import { Settings } from './Settings'
import { Landing } from './Landing'
import { setThemePref, useApplyTheme, useTheme } from './theme'

vi.mock('./api', () => ({ api: { history: vi.fn() } }))

const user = { id: 'u1', email: 'person@example.com', created_at: '2026-01-05T10:00:00Z' }

function Themed({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme()
  useApplyTheme(theme)
  return <>{children}</>
}

afterEach(() => {
  cleanup()
  act(() => setThemePref('light'))
  localStorage.clear()
})

describe('theme', () => {
  it('toggles dark mode from the header, persists it, and clears it on unmount', () => {
    act(() => setThemePref('light'))
    const { unmount } = render(<Themed><AppHeader view="dashboard" user={user} mobileOpen={false} onOpenMenu={() => {}} menuButtonRef={{ current: null }} onSettings={() => {}} onLogout={async () => {}} /></Themed>)
    expect(document.documentElement.dataset.theme).toBe('light')

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem('carbonwise.theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Switch to light theme' })).toBeTruthy()

    unmount() // signing out returns to the light public page
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('offers Light, Dark and System in Settings', () => {
    act(() => setThemePref('system'))
    render(<Themed><Settings user={user} onLogout={async () => {}} /></Themed>)
    const group = screen.getByRole('group', { name: 'Theme' })
    expect(group.querySelector('[aria-pressed="true"]')?.textContent).toContain('System')
    expect(screen.getByText(/Following your device setting/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(screen.getByRole('button', { name: 'Dark' }).getAttribute('aria-pressed')).toBe('true')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('can be switched from the public landing page', () => {
    act(() => setThemePref('light'))
    render(<Themed><Landing onAuth={() => {}} /></Themed>)
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })
})
