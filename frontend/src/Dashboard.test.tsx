import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, type Calculation, type CalculationResult, type Category } from './api'
import { Dashboard } from './Dashboard'
import { breakdown, buildSeries, compareValues, coverageRows, niceMax, sameCoverage } from './dashboardData'

vi.mock('./api', () => ({ api: { history: vi.fn() } }))

function category(activity: string, emissions: number | null, status: Category['status'] = 'calculated', reason: string | null = null): Category {
  return { status, activity_type: activity, fuel_energy_source: activity, activity_amount: emissions === null ? null : 1, activity_unit: 'unit', emissions_kg_co2: emissions, reason }
}

function result(parts: { electricity?: number; lpg?: number; petrolUnresolved?: boolean }): CalculationResult {
  const categories: Record<string, Category> = {
    electricity: parts.electricity !== undefined ? category('electricity', parts.electricity) : category('electricity', null, 'not_provided'),
    lpg: parts.lpg !== undefined ? category('lpg', parts.lpg) : category('lpg', null, 'not_provided'),
    petrol: parts.petrolUnresolved ? category('petrol', null, 'not_calculated', 'Petrol factor is unresolved.') : category('petrol', null, 'not_provided'),
    diesel: category('diesel', null, 'not_provided'),
  }
  const electricity = parts.electricity ?? 0
  const lpg = parts.lpg ?? 0
  return {
    calculation_status: parts.petrolUnresolved ? 'partial' : 'complete_for_provided_inputs',
    total_is_partial: Boolean(parts.petrolUnresolved),
    total_emissions_kg_co2: electricity + lpg,
    direct_emissions_kg_co2: lpg,
    indirect_emissions_kg_co2: electricity,
    categories,
    not_provided_categories: Object.keys(categories).filter((key) => categories[key].status === 'not_provided'),
    excluded_categories: parts.petrolUnresolved ? { petrol: 'Petrol factor is unresolved.' } : {},
    footprint_scope_note: 'Covers supplied activities only.',
    unit: 'kgCO2/month',
  }
}

function calc(id: string, day: number, parts: Parameters<typeof result>[0]): Calculation {
  const r = result(parts)
  return { id, input: {}, result: r, total_emissions_kg_co2: r.total_emissions_kg_co2, created_at: `2026-0${Math.min(day, 9)}-0${Math.min(day, 9)}T10:00:00Z` }
}

beforeEach(() => { vi.resetAllMocks() })

describe('dashboard data helpers', () => {
  it('orders the series oldest first and keeps uncalculated categories null', () => {
    const series = buildSeries([calc('b', 2, { electricity: 100 }), calc('a', 1, { electricity: 80, lpg: 20 })])
    expect(series.map((point) => point.id)).toEqual(['a', 'b'])
    expect(series[1].lpg).toBeNull()
  })

  it('compares values, with no percentage against a zero baseline', () => {
    expect(compareValues(90, 100)).toEqual({ delta: -10, percent: -10, direction: 'down' })
    expect(compareValues(5, 0)).toEqual({ delta: 5, percent: null, direction: 'up' })
    expect(compareValues(5, 5)?.direction).toBe('flat')
    expect(compareValues(null, 5)).toBeNull()
  })

  it('only treats totals as comparable when the same categories were calculated', () => {
    expect(sameCoverage(result({ electricity: 1, lpg: 2 }), result({ electricity: 3, lpg: 4 }))).toBe(true)
    expect(sameCoverage(result({ electricity: 1 }), result({ electricity: 3, lpg: 4 }))).toBe(false)
  })

  it('builds a breakdown sorted by size with shares summing to 100', () => {
    const rows = breakdown(result({ electricity: 30, lpg: 70 }))
    expect(rows.map((row) => row.key)).toEqual(['lpg', 'electricity'])
    expect(rows[0].share + rows[1].share).toBeCloseTo(100)
  })

  it('reports coverage for all four categories with exclusion reasons', () => {
    const rows = coverageRows(result({ electricity: 10, petrolUnresolved: true }))
    expect(rows.map((row) => row.status)).toEqual(['calculated', 'not_provided', 'not_calculated', 'not_provided'])
    expect(rows[2].reason).toBe('Petrol factor is unresolved.')
  })

  it('rounds axis maxima up to 1, 2 or 5 × 10ⁿ', () => {
    expect(niceMax(412)).toBe(500)
    expect(niceMax(150)).toBe(200)
    expect(niceMax(0)).toBe(1)
  })
})

describe('Dashboard', () => {
  it('shows a single call to action on first visit', async () => {
    const setView = vi.fn()
    vi.mocked(api.history).mockResolvedValue({ items: [], limit: 12, offset: 0 })
    render(<Dashboard setView={setView} />)

    expect(await screen.findByRole('heading', { name: 'Your first baseline starts here' })).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByText('Petrol · factor pending')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /Calculate my footprint/ }))
    expect(setView).toHaveBeenCalledWith('calculator')
  })

  it('shows the latest total with change against a comparable previous calculation', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [calc('new', 3, { electricity: 72, lpg: 18 }), calc('old', 2, { electricity: 80, lpg: 20 }), calc('first', 1, { electricity: 90, lpg: 30 })], limit: 12, offset: 0 })
    render(<Dashboard setView={vi.fn()} />)

    const hero = await screen.findByRole('region', { name: 'Latest monthly footprint' })
    expect(hero.textContent).toContain('90.0')
    expect(hero.textContent).toContain('10.0% vs previous')
    expect(hero.textContent).toContain('2 of 4 categories calculated')
    expect(api.history).toHaveBeenCalledWith(0, 12)
    expect(screen.getByRole('img', { name: /across 3 calculations/ })).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'Recent calculations' })).getAllByRole('listitem')).toHaveLength(3)
  })

  it('does not compare totals when the activities supplied differ', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [calc('new', 2, { electricity: 72, lpg: 18 }), calc('old', 1, { electricity: 80 })], limit: 12, offset: 0 })
    render(<Dashboard setView={vi.fn()} />)

    const hero = await screen.findByRole('region', { name: 'Latest monthly footprint' })
    expect(hero.textContent).toContain('not directly comparable')
    expect(hero.textContent).not.toContain('vs previous')
  })

  it('handles a single partial calculation honestly', async () => {
    const setView = vi.fn()
    vi.mocked(api.history).mockResolvedValue({ items: [calc('only', 1, { electricity: 50, petrolUnresolved: true })], limit: 12, offset: 0 })
    render(<Dashboard setView={setView} />)

    expect(await screen.findByText(/Partial — a supplied activity could not be calculated/)).toBeTruthy()
    expect(screen.getByText('Your trend appears after your second calculation.')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'LPG emissions' })).getByText('Not provided')).toBeTruthy()
    const coverage = screen.getByRole('region', { name: 'Data coverage' })
    expect(within(coverage).getByText('Petrol factor is unresolved.')).toBeTruthy()
    expect(within(coverage).getByText('Covers supplied activities only.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /View all/ }))
    expect(setView).toHaveBeenCalledWith('history')
  })
})

describe('pull to refresh', () => {
  function pull(distance: number) {
    fireEvent.touchStart(window, { touches: [{ clientY: 10 }] })
    fireEvent.touchMove(window, { touches: [{ clientY: 10 + distance }] })
    fireEvent.touchEnd(window, { touches: [] })
  }

  it('reloads in place when pulled far enough from the top, without the loading skeleton', async () => {
    vi.mocked(api.history).mockResolvedValue({ items: [calc('a', 2, { electricity: 72 }), calc('b', 1, { electricity: 80 })], limit: 12, offset: 0 })
    render(<Dashboard setView={vi.fn()} />)
    await screen.findByLabelText('Latest monthly footprint')
    expect(api.history).toHaveBeenCalledTimes(1)

    pull(40) // 20px after resistance: below the threshold
    expect(api.history).toHaveBeenCalledTimes(1)

    pull(220)
    await waitFor(() => expect(api.history).toHaveBeenCalledTimes(2))
    expect(screen.queryByText('Loading your latest calculation…')).toBeNull()
    expect(screen.getByLabelText('Latest monthly footprint')).toBeTruthy()
  })
})
