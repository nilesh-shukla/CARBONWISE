import React, { useState } from 'react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { api, refresh, type Calculation, type CalculationResult, type User } from './api'
import { App, AuthDialog, Dashboard, History, ResultCard, Workspace } from './main'

vi.mock('./api', () => ({
  api: {
    register: vi.fn(),
    login: vi.fn(),
    me: vi.fn(),
    logout: vi.fn(),
    calculate: vi.fn(),
    history: vi.fn(),
  },
  refresh: vi.fn(),
}))

const user: User = { id: 'user-1', email: 'person@example.test', created_at: '2026-01-01T00:00:00Z' }
const emptyPage = { items: [] as Calculation[], limit: 20, offset: 0 }

function result(overrides: Partial<CalculationResult> = {}): CalculationResult {
  return {
    calculation_status: 'complete_for_provided_inputs',
    total_is_partial: false,
    total_emissions_kg_co2: 0,
    direct_emissions_kg_co2: 0,
    indirect_emissions_kg_co2: 0,
    categories: {
      electricity: {
        status: 'calculated', activity_type: 'electricity', fuel_energy_source: 'grid',
        activity_amount: 0, activity_unit: 'kWh/month', emissions_kg_co2: 0, reason: null,
      },
    },
    not_provided_categories: [],
    excluded_categories: {},
    footprint_scope_note: 'Covers supplied activities only.',
    unit: 'kgCO2/month',
    ...overrides,
  }
}

function calculation(id: string, total = 0): Calculation {
  return {
    id,
    input: { electricity_kwh_per_month: 0 },
    result: result({ total_emissions_kg_co2: total }),
    total_emissions_kg_co2: total,
    created_at: '2026-01-01T00:00:00Z',
  }
}

function setMobileViewport(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: vi.fn().mockReturnValue({
      matches,
      media: '(max-width: 800px)',
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(refresh).mockResolvedValue(false)
  vi.mocked(api.me).mockResolvedValue(user)
  vi.mocked(api.history).mockResolvedValue(emptyPage)
  vi.mocked(api.logout).mockResolvedValue(undefined)
})

afterEach(() => {
  Object.defineProperty(window, 'matchMedia', { configurable: true, value: undefined })
})

describe('session and navigation', () => {
  it('restores a valid session into the dashboard', async () => {
    vi.mocked(refresh).mockResolvedValue(true)

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeTruthy()
    expect(screen.getByText(user.email)).toBeTruthy()
  })

  it('keeps the workspace open and reports an unconfirmed logout failure', async () => {
    vi.mocked(refresh).mockResolvedValue(true)
    vi.mocked(api.logout).mockRejectedValue(new Error('network unavailable'))

    render(<App />)
    await screen.findByRole('heading', { name: 'Overview' })
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }))
    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of CarbonWise?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))

    expect((await screen.findByRole('alert')).textContent).toContain('server did not confirm sign-out')
    expect(screen.getByText(user.email)).toBeTruthy()
  })

  it('marks a closed mobile sidebar hidden and inert, with named menu controls', () => {
    setMobileViewport(true)

    const props = { user, view: 'dashboard' as const, setView: vi.fn(), onLogout: vi.fn(), logoutError: '', setMobileOpen: vi.fn() }
    const { rerender } = render(<Workspace {...props} mobileOpen={false} />)

    const sidebar = document.getElementById('workspace-sidebar')
    expect(sidebar?.getAttribute('aria-hidden')).toBe('true')
    expect(sidebar?.hasAttribute('inert')).toBe(true)
    expect(within(sidebar as HTMLElement).queryByRole('button', { name: 'Overview' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Open navigation menu' }).getAttribute('aria-expanded')).toBe('false')
    // The bottom tab bar is the visible navigation while the drawer is closed.
    const tabs = screen.getByRole('navigation', { name: 'Quick navigation' })
    expect(within(tabs).getByRole('button', { name: 'Overview' }).getAttribute('aria-current')).toBe('page')

    rerender(<Workspace {...props} mobileOpen />)
    expect(sidebar?.hasAttribute('inert')).toBe(false)
    expect(screen.getByRole('button', { name: 'Overview' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Overview' }))

    expect(screen.queryByRole('navigation', { name: 'Quick navigation' })).toBeNull()

    rerender(<Workspace {...props} mobileOpen={false} />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open navigation menu' }))
  })

  it('navigates from the mobile tab bar and hides it on desktop', () => {
    setMobileViewport(true)
    const setView = vi.fn()
    const props = { user, view: 'dashboard' as const, setView, onLogout: vi.fn(), logoutError: '', setMobileOpen: vi.fn(), mobileOpen: false }
    const { unmount } = render(<Workspace {...props} />)
    const tabs = screen.getByRole('navigation', { name: 'Quick navigation' })
    fireEvent.click(within(tabs).getByRole('button', { name: 'New' }))
    expect(setView).toHaveBeenCalledWith('calculator')
    fireEvent.click(within(tabs).getByRole('button', { name: 'History' }))
    expect(setView).toHaveBeenCalledWith('history')
    unmount()

    setMobileViewport(false)
    render(<Workspace {...props} />)
    expect(screen.queryByRole('navigation', { name: 'Quick navigation' })).toBeNull()
  })
})

describe('sign-out confirmation', () => {
  async function openWorkspace() {
    vi.mocked(refresh).mockResolvedValue(true)
    render(<App />)
    await screen.findByRole('heading', { name: 'Overview' })
  }

  it('asks before signing out, focusing Cancel, and cancelling keeps the session', async () => {
    await openWorkspace()
    const trigger = screen.getByRole('button', { name: 'Sign out' })
    trigger.focus()
    fireEvent.click(trigger)

    const dialog = await screen.findByRole('alertdialog', { name: 'Sign out of CarbonWise?' })
    expect(dialog.getAttribute('aria-modal')).toBe('true')
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(api.logout).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(api.logout).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(trigger)
  })

  it('closes on Escape and traps Tab inside the dialog', async () => {
    await openWorkspace()
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('alertdialog')
    const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
    const confirm = within(dialog).getByRole('button', { name: 'Sign out' })

    confirm.focus()
    fireEvent.keyDown(dialog, { key: 'Tab' })
    expect(document.activeElement).toBe(cancel)
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(confirm)

    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    expect(api.logout).not.toHaveBeenCalled()
  })

  it('signs out after confirming, from the account menu too', async () => {
    await openWorkspace()
    fireEvent.click(screen.getByRole('button', { name: 'Account menu' }))
    fireEvent.click(screen.getByRole('menuitem', { name: /Sign out/ }))
    const dialog = await screen.findByRole('alertdialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Sign out' }))

    await waitFor(() => expect(api.logout).toHaveBeenCalledTimes(1))
    expect(await screen.findByRole('button', { name: /sign in/i })).toBeTruthy()
  })
})

describe('authentication dialog accessibility', () => {
  function DialogHarness() {
    const [open, setOpen] = useState(false)
    return <><button onClick={() => setOpen(true)}>Open dialog</button>{open && <AuthDialog mode="login" onClose={() => setOpen(false)} onSuccess={vi.fn()} />}</>
  }

  it('announces itself, focuses the first field, traps Tab, and closes on Escape restoring focus', async () => {
    render(<DialogHarness />)
    const trigger = screen.getByRole('button', { name: 'Open dialog' })
    trigger.focus()
    fireEvent.click(trigger)

    const dialog = await screen.findByRole('dialog', { name: 'Welcome back' })
    const email = screen.getByRole('textbox', { name: 'Email address' })
    expect(document.activeElement).toBe(email)
    expect(screen.getByRole('button', { name: 'Close sign in dialog' })).toBeTruthy()

    // The "Create an account" switch is the last control in the dialog.
    const last = screen.getByRole('button', { name: 'Create an account' })
    last.focus()
    fireEvent.keyDown(dialog, { key: 'Tab', code: 'Tab', bubbles: true })
    const closeButton = screen.getByRole('button', { name: 'Close sign in dialog' })
    expect(document.activeElement).toBe(closeButton)
    fireEvent.keyDown(dialog, { key: 'Tab', code: 'Tab', shiftKey: true, bubbles: true })
    expect(document.activeElement).toBe(last)
    fireEvent.keyDown(dialog, { key: 'Escape', code: 'Escape', bubbles: true })

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(trigger)
    expect(dialog.getAttribute('aria-modal')).toBe('true')
  })
})

describe('dashboard and calculation history states', () => {
  it('shows dashboard loading then empty state', async () => {
    let resolveHistory!: (value: typeof emptyPage) => void
    vi.mocked(api.history).mockReturnValue(new Promise((resolve) => { resolveHistory = resolve }))

    render(<Dashboard setView={vi.fn()} />)
    expect(screen.getByRole('status').textContent).toContain('Loading your latest calculation')

    await act(async () => resolveHistory(emptyPage))
    expect(await screen.findByText('Your first baseline starts here')).toBeTruthy()
  })

  it('shows dashboard errors and allows retry', async () => {
    vi.mocked(api.history).mockRejectedValueOnce(new Error('dashboard unavailable')).mockResolvedValueOnce(emptyPage)

    render(<Dashboard setView={vi.fn()} />)
    expect((await screen.findByRole('alert')).textContent).toContain('dashboard unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('Your first baseline starts here')).toBeTruthy()
  })

  it('shows a history error and retries successfully', async () => {
    vi.mocked(api.history).mockRejectedValueOnce(new Error('service unavailable')).mockResolvedValueOnce(emptyPage)

    render(<History />)
    expect((await screen.findByRole('alert')).textContent).toContain('service unavailable')
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))

    expect(await screen.findByText('No calculations yet')).toBeTruthy()
    expect(api.history).toHaveBeenCalledTimes(2)
  })

  it('paginates with the backend limit/offset contract', async () => {
    const firstPage = { items: Array.from({ length: 21 }, (_, index) => calculation(`record-${index}`)), limit: 21, offset: 0 }
    const secondPage = { items: [calculation('record-20', 1)], limit: 21, offset: 20 }
    vi.mocked(api.history).mockResolvedValueOnce(firstPage).mockResolvedValueOnce(secondPage)

    render(<History />)
    expect(await screen.findByText('Records 1–20')).toBeTruthy()
    expect(api.history).toHaveBeenLastCalledWith(0, 21)
    fireEvent.click(screen.getByRole('button', { name: /Older/ }))

    expect(await screen.findByText('Records 21–21')).toBeTruthy()
    expect(api.history).toHaveBeenLastCalledWith(20, 21)
    expect((screen.getByRole('button', { name: /Older/ }) as HTMLButtonElement).disabled).toBe(true)
  })
})

describe('calculation result rendering', () => {
  it('shows excluded categories and reasons', () => {
    render(<ResultCard result={result({ total_is_partial: true, calculation_status: 'partial', excluded_categories: { petrol: 'Fuel factor is unresolved.' } })} />)

    expect(screen.getByText('Fuel factor is unresolved.')).toBeTruthy()
    expect(screen.getByText('Not calculated')).toBeTruthy()
    expect(screen.getByText(/Partial — a supplied activity could not be calculated/)).toBeTruthy()
  })

  it('renders all-zero category bars with a finite width', () => {
    const { container } = render(<ResultCard result={result()} />)

    const bar = container.querySelector('.dash-stack i')
    // Bars animate from 0 to their share; with an all-zero total the share is 0, never NaN.
    expect(bar?.getAttribute('style')).toMatch(/width: 0(%|px)?\b|width: 0;/)
    expect(bar?.getAttribute('style')).not.toContain('NaN')
  })
})

describe('registration password policy', () => {
  function fill(email: string, password: string) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Email address' }), { target: { value: email } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  }

  it('shows each requirement and marks them as met while typing', () => {
    render(<AuthDialog mode="register" onClose={vi.fn()} onSuccess={vi.fn()} />)
    const rules = screen.getByRole('list', { name: 'Password requirements' })
    expect(rules.querySelectorAll('li.met').length).toBe(0)
    fill('person@example.test', 'abcdefgh')
    expect(rules.querySelectorAll('li.met').length).toBe(1)
    fill('person@example.test', 'Abcdef1!')
    expect(rules.querySelectorAll('li.met').length).toBe(4)
  })

  it.each(['Abc1!', 'abcdefg1!', 'Abcdefgh!', 'Abcdefgh1'])('blocks registration with weak password %s', (weak) => {
    render(<AuthDialog mode="register" onClose={vi.fn()} onSuccess={vi.fn()} />)
    fill('person@example.test', weak)
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByRole('alert').textContent).toMatch(/meets every requirement/)
    expect(api.register).not.toHaveBeenCalled()
  })

  it('submits a password that satisfies the policy', async () => {
    vi.mocked(api.register).mockResolvedValue(user)
    const onSuccess = vi.fn()
    render(<AuthDialog mode="register" onClose={vi.fn()} onSuccess={onSuccess} />)
    fill('person@example.test', 'Abcdef1!')
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(user))
    expect(api.register).toHaveBeenCalledWith('person@example.test', 'Abcdef1!')
  })

  it('does not apply the policy at sign-in so existing accounts still work', async () => {
    vi.mocked(api.login).mockResolvedValue(user)
    render(<AuthDialog mode="login" onClose={vi.fn()} onSuccess={vi.fn()} />)
    expect(screen.queryByRole('list', { name: 'Password requirements' })).toBeNull()
    fill('person@example.test', 'old-long-lowercase-password')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(api.login).toHaveBeenCalledWith('person@example.test', 'old-long-lowercase-password'))
  })

  it('lets a registered user switch from create account to sign in', async () => {
    vi.mocked(api.login).mockResolvedValue(user)
    const onSuccess = vi.fn()
    render(<AuthDialog mode="register" onClose={vi.fn()} onSuccess={onSuccess} />)
    fill('person@example.test', 'old-password')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(screen.getByRole('dialog', { name: 'Welcome back' })).toBeTruthy()
    expect(screen.queryByRole('list', { name: 'Password requirements' })).toBeNull()
    // The email is kept; the password is cleared for the new mode.
    expect((screen.getByRole('textbox', { name: 'Email address' }) as HTMLInputElement).value).toBe('person@example.test')
    expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'old-password' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith(user))
    expect(api.register).not.toHaveBeenCalled()
  })

  it('lets a new user switch from sign in to create account', () => {
    render(<AuthDialog mode="login" onClose={vi.fn()} onSuccess={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(screen.getByRole('dialog', { name: 'Start with your baseline' })).toBeTruthy()
    expect(screen.getByRole('list', { name: 'Password requirements' })).toBeTruthy()
  })
})
