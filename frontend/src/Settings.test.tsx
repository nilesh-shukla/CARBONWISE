import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { api, type Calculation, type User } from './api'
import { Settings } from './Settings'
import { exportFilename, fetchAllCalculations, toCsv } from './settingsExport'

vi.mock('./api', () => ({ api: { history: vi.fn() } }))

const user: User = { id: 'u1', email: 'person@example.test', created_at: '2026-01-15T00:00:00Z' }

function calc(id: string, input: Calculation['input']): Calculation {
  return {
    id, input, created_at: '2026-12-01T10:00:00Z', total_emissions_kg_co2: 0,
    result: {
      calculation_status: 'complete_for_provided_inputs', total_is_partial: false, total_emissions_kg_co2: 0, direct_emissions_kg_co2: 0, indirect_emissions_kg_co2: 0,
      categories: { electricity: { status: 'calculated', activity_type: 'electricity', fuel_energy_source: 'grid', activity_amount: 0, activity_unit: 'kWh/month', emissions_kg_co2: 0, reason: null } },
      not_provided_categories: [], excluded_categories: {}, footprint_scope_note: '', unit: 'kgCO2/month',
    },
  }
}

beforeEach(() => { vi.resetAllMocks() })

describe('history export helpers', () => {
  it('pages through history in API-sized chunks until a short page', async () => {
    const fetchPage = vi.fn()
      .mockResolvedValueOnce({ items: Array.from({ length: 100 }, (_, i) => calc(`a${i}`, {})) })
      .mockResolvedValueOnce({ items: [calc('last', {})] })
    const all = await fetchAllCalculations(fetchPage)
    expect(all).toHaveLength(101)
    expect(fetchPage).toHaveBeenNthCalledWith(1, 0, 100)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 100, 100)
  })

  it('writes blank for not provided and 0 for a supplied zero', () => {
    const [header, row] = toCsv([calc('c1', { electricity_kwh_per_month: 0, region: 'India' })]).trim().split('\r\n')
    const cells = Object.fromEntries(header.split(',').map((name, i) => [name, row.split(',')[i]]))
    expect(cells.electricity_kwh_per_month).toBe('0')
    expect(cells.lpg_kg_per_month).toBe('')
    expect(cells.electricity_kg_co2).toBe('0')
    expect(cells.lpg_kg_co2).toBe('')
  })

  it('names files by date', () => {
    expect(exportFilename('csv', new Date(2026, 11, 10))).toBe('carbonwise-history-2026-12-10.csv')
  })
})

describe('Settings', () => {
  it('shows profile details and methodology sources', () => {
    render(<Settings user={user} onLogout={vi.fn()} />)
    expect(screen.getByText('person@example.test')).toBeTruthy()
    expect(screen.getByText('CO₂ only (not CO₂e)')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Central Electricity Authority/ }).getAttribute('href')).toContain('cea.nic.in')
    expect(screen.getByText('Petrol and diesel')).toBeTruthy()
  })

  it('exports all calculations as CSV', async () => {
    const createObjectURL = vi.fn().mockReturnValue('blob:mock')
    const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL }
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()
    onTestFinished(() => { URL.createObjectURL = original.create; URL.revokeObjectURL = original.revoke })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
    vi.mocked(api.history).mockResolvedValue({ items: [calc('c1', { electricity_kwh_per_month: 100 }), calc('c2', {})], limit: 100, offset: 0 })

    render(<Settings user={user} onLogout={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Export as CSV/ }))

    expect(await screen.findByText('Exported 2 calculations as CSV.')).toBeTruthy()
    expect(api.history).toHaveBeenCalledWith(0, 100)
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('explains when there is nothing to export', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [], limit: 100, offset: 0 })
    render(<Settings user={user} onLogout={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Export as JSON/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('no calculations to export')
  })

  it('signs out', async () => {
    const onLogout = vi.fn().mockResolvedValue(undefined)
    render(<Settings user={user} onLogout={onLogout} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onLogout).toHaveBeenCalledTimes(1)
  })
})
