import { createRef } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { User } from './api'
import { AppHeader, Sidebar, initialCollapsed, saveCollapsed } from './Shell'

const user: User = { id: 'u1', email: 'person@example.test', created_at: '2026-01-01T00:00:00Z' }

function renderSidebar(collapsed: boolean, overrides: Partial<Parameters<typeof Sidebar>[0]> = {}) {
  const props = { view: 'history', setView: vi.fn(), onLogout: vi.fn().mockResolvedValue(undefined), collapsed, onToggleCollapsed: vi.fn(), hidden: false, mobileOpen: false, onClose: vi.fn(), ...overrides }
  render(<Sidebar {...props} />)
  return props
}

beforeEach(() => { window.localStorage.clear() })

describe('Sidebar', () => {
  it('marks the current page and navigates', () => {
    const props = renderSidebar(false)
    expect(screen.getByRole('button', { name: 'History' }).getAttribute('aria-current')).toBe('page')
    fireEvent.click(screen.getByRole('button', { name: 'Overview' }))
    expect(props.setView).toHaveBeenCalledWith('dashboard')
  })

  it('keeps labels as accessible names when collapsed', () => {
    const props = renderSidebar(true)
    expect(document.getElementById('workspace-sidebar')?.classList.contains('collapsed')).toBe(true)
    expect(screen.getByRole('button', { name: 'New calculation' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy()
    const toggle = screen.getByRole('button', { name: 'Expand sidebar' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(props.onToggleCollapsed).toHaveBeenCalledTimes(1)
  })

  it('remembers the collapsed preference', () => {
    saveCollapsed(true)
    expect(initialCollapsed()).toBe(true)
    saveCollapsed(false)
    expect(initialCollapsed()).toBe(false)
  })
})

describe('AppHeader account menu', () => {
  function renderHeader() {
    const onSettings = vi.fn()
    const onLogout = vi.fn().mockResolvedValue(undefined)
    render(<AppHeader view="dashboard" user={user} mobileOpen={false} onOpenMenu={vi.fn()} menuButtonRef={createRef()} onSettings={onSettings} onLogout={onLogout} />)
    return { onSettings, onLogout }
  }

  it('shows the page title and context', () => {
    renderHeader()
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(screen.getByText(/Good (morning|afternoon|evening)/)).toBeTruthy()
  })

  it('opens with focus on the first item, supports arrows and Escape', async () => {
    renderHeader()
    const trigger = screen.getByRole('button', { name: 'Account menu' })
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const items = screen.getAllByRole('menuitem')
    expect(document.activeElement).toBe(items[0])
    fireEvent.keyDown(items[0], { key: 'ArrowDown' })
    expect(document.activeElement).toBe(items[1])
    fireEvent.keyDown(items[1], { key: 'Escape' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })

  it('routes to settings and signs out from the menu', () => {
    const { onSettings, onLogout } = renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Account settings/ }))
    expect(onSettings).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/ }))
    expect(onLogout).toHaveBeenCalledTimes(1)
  })

  it('closes when clicking outside', async () => {
    renderHeader()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.mouseDown(document.body)
    expect(screen.getByRole('button', { name: 'Account menu' }).getAttribute('aria-expanded')).toBe('false')
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  })
})
