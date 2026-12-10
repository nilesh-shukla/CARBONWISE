import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, type Calculation, type CalculationResult, type Category } from './api'
import { History, groupByMonth } from './History'

vi.mock('./api', () => ({ api: { history: vi.fn() } }))

const cat = (status: Category['status'], emissions: number | null, reason: string | null = null): Category =>
  ({ status, activity_type: 'x', fuel_energy_source: 'x', activity_amount: emissions === null ? null : 1, activity_unit: 'u', emissions_kg_co2: emissions, reason })

function calc(id: string, created: string, electricity: number, lpg?: number, petrol = false): Calculation {
  const reason = 'Petrol factor is unresolved.'
  const result: CalculationResult = {
    calculation_status: petrol ? 'partial' : 'complete_for_provided_inputs', total_is_partial: petrol,
    total_emissions_kg_co2: electricity + (lpg ?? 0), direct_emissions_kg_co2: lpg ?? 0, indirect_emissions_kg_co2: electricity,
    categories: { electricity: cat('calculated', electricity), lpg: lpg === undefined ? cat('not_provided', null) : cat('calculated', lpg), petrol: petrol ? cat('not_calculated', null, reason) : cat('not_provided', null), diesel: cat('not_provided', null) },
    not_provided_categories: [], excluded_categories: petrol ? { petrol: reason } : {}, footprint_scope_note: 'Covers supplied activities only.', unit: 'kgCO2/month',
  }
  const input = { electricity_kwh_per_month: 150, ...(lpg !== undefined ? { lpg_kg_per_month: 7.1 } : {}), ...(petrol ? { petrol_litres_per_month: 20 } : {}), region: 'India' }
  return { id, input, result, total_emissions_kg_co2: result.total_emissions_kg_co2, created_at: created }
}

beforeEach(() => { vi.resetAllMocks() })

describe('History', () => {
  it('groups records by month, newest first', () => {
    const groups = groupByMonth([calc('a', '2026-12-05T10:00:00Z', 90), calc('b', '2026-12-01T10:00:00Z', 95), calc('c', '2026-11-20T10:00:00Z', 100)])
    expect(groups.map((group) => group.items.length)).toEqual([2, 1])
  })

  it('shows change only against a comparable older calculation', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [
      calc('new', '2026-12-05T10:00:00Z', 90), calc('mid', '2026-11-20T10:00:00Z', 100), calc('old', '2026-10-20T10:00:00Z', 80, 20),
    ], limit: 21, offset: 0 })
    render(<History />)

    const rows = await screen.findAllByRole('button', { expanded: false })
    expect(rows[0].textContent).toContain('10.0%')
    expect(rows[1].textContent).toContain('Not comparable')
    expect(rows[2].textContent).toContain('—')
  })

  it('expands a record to show its inputs, breakdown and coverage', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [calc('p', '2026-12-05T10:00:00Z', 107.4, 21.2, true)], limit: 21, offset: 0 })
    render(<History />)

    const row = await screen.findByRole('button', { expanded: false })
    expect(row.textContent).toContain('Partial')
    fireEvent.click(row)
    expect(row.getAttribute('aria-expanded')).toBe('true')
    const inputs = screen.getByLabelText('Inputs used')
    expect(within(inputs).getByText('Petrol')).toBeTruthy()
    expect(screen.getByText('Petrol factor is unresolved.')).toBeTruthy()
    expect(screen.getByText('Where it comes from')).toBeTruthy()
    fireEvent.click(row)
    expect(row.getAttribute('aria-expanded')).toBe('false')
  })

  it('disables Older when exactly one page of records exists', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: Array.from({ length: 20 }, (_, i) => calc(`r${i}`, '2026-12-05T10:00:00Z', 90)), limit: 21, offset: 0 })
    render(<History />)
    expect(await screen.findByText('Records 1–20')).toBeTruthy()
    expect((screen.getByRole('button', { name: /Older/ }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('offers a calculation from the empty state', async () => {
    const setView = vi.fn()
    vi.mocked(api.history).mockResolvedValue({ items: [], limit: 21, offset: 0 })
    render(<History setView={setView} />)
    fireEvent.click(await screen.findByRole('button', { name: /Calculate my footprint/ }))
    expect(setView).toHaveBeenCalledWith('calculator')
  })
})
