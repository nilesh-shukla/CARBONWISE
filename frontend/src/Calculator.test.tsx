import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { api, type Calculation, type CalculationResult } from './api'
import { Calculator } from './Calculator'
import { EMPTY_FORM, buildInput, formFromInput, parseAmount, previewStatus } from './calculatorForm'

vi.mock('./api', () => ({ api: { history: vi.fn(), calculate: vi.fn() } }))

function savedCalc(total: number, input: Calculation['input'], created = '2026-12-10T10:00:00Z'): Calculation {
  const result: CalculationResult = {
    calculation_status: 'complete_for_provided_inputs', total_is_partial: false, total_emissions_kg_co2: total,
    direct_emissions_kg_co2: 0, indirect_emissions_kg_co2: total,
    categories: {
      electricity: { status: 'calculated', activity_type: 'electricity', fuel_energy_source: 'grid', activity_amount: 1, activity_unit: 'kWh/month', emissions_kg_co2: total, reason: null },
      lpg: { status: 'not_provided', activity_type: 'lpg', fuel_energy_source: 'lpg', activity_amount: null, activity_unit: 'kg/month', emissions_kg_co2: null, reason: null },
    },
    not_provided_categories: ['lpg', 'petrol', 'diesel'], excluded_categories: {}, footprint_scope_note: 'Covers supplied activities only.', unit: 'kgCO2/month',
  }
  return { id: `c-${total}`, input, result, total_emissions_kg_co2: total, created_at: created }
}

const electricityInput = () => screen.getByRole('textbox', { name: 'Grid electricity' })

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(api.history).mockResolvedValue({ items: [], limit: 1, offset: 0 })
})

describe('calculator form mapping', () => {
  it('keeps blank omitted and explicit zero as zero', () => {
    const { input, supplied } = buildInput({ ...EMPTY_FORM, electricity: '0' })
    expect(input).toEqual({ region: 'India', electricity_kwh_per_month: 0 })
    expect(supplied).toBe(1)
  })

  it('converts a two-month bill and cylinder refills to monthly amounts', () => {
    const { input } = buildInput({ ...EMPTY_FORM, electricity: '300', billMonths: 2, lpgMode: 'cylinders', lpgRefills: '0.5', cylinderKg: 14.2 })
    expect(input.electricity_kwh_per_month).toBe(150)
    expect(input.lpg_kg_per_month).toBe(7.1)
  })

  it('rejects negative and non-numeric values', () => {
    expect(parseAmount('-1').kind).toBe('invalid')
    expect(parseAmount('abc').kind).toBe('invalid')
    expect(buildInput({ ...EMPTY_FORM, lpg: '-2' }).errors.lpg).toBeTruthy()
  })

  it('previews petrol and diesel as saved but not calculated', () => {
    expect(previewStatus('petrol', { kind: 'value', value: 10 })).toBe('pending')
    expect(previewStatus('electricity', { kind: 'value', value: 0 })).toBe('zero')
    expect(previewStatus('lpg', { kind: 'blank' })).toBe('blank')
  })

  it('prefills from a saved input snapshot', () => {
    expect(formFromInput({ electricity_kwh_per_month: 120, region: 'India' })).toMatchObject({ electricity: '120', lpg: '', billMonths: 1, lpgMode: 'kg' })
  })
})

describe('Calculator', () => {
  it('requires at least one activity', async () => {
    render(<Calculator setView={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Calculate & save/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('Add at least one activity')
    expect(api.calculate).not.toHaveBeenCalled()
  })

  it('shows inline errors for invalid values', async () => {
    render(<Calculator setView={vi.fn()} />)
    fireEvent.change(electricityInput(), { target: { value: '-5' } })
    fireEvent.click(screen.getByRole('button', { name: /Calculate & save/ }))
    expect(await screen.findByText('Amounts can’t be negative.')).toBeTruthy()
    expect(electricityInput().getAttribute('aria-invalid')).toBe('true')
    expect(api.calculate).not.toHaveBeenCalled()
  })

  it('updates the summary as the user types and sends converted amounts', async () => {
    vi.mocked(api.calculate).mockResolvedValue(savedCalc(107.4, { electricity_kwh_per_month: 150, region: 'India' }))
    render(<Calculator setView={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: '2 months' }))
    fireEvent.change(electricityInput(), { target: { value: '300' } })
    expect(document.querySelector('.calc-derived')?.textContent).toBe('= 150 kWh per month')
    const summary = screen.getByRole('complementary', { name: 'Before you calculate' })
    expect(within(summary).getByText('Will be calculated')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Calculate & save/ }))
    expect(await screen.findByRole('heading', { name: 'Your footprint snapshot' })).toBeTruthy()
    expect(api.calculate).toHaveBeenCalledWith({ region: 'India', electricity_kwh_per_month: 150 })
    expect(screen.getByRole('region', { name: 'Monthly footprint result' }).textContent).toContain('107.40')
  })

  it('keeps petrol and diesel tucked away with an honest warning', () => {
    render(<Calculator setView={vi.fn()} />)
    const toggle = screen.getByRole('button', { name: /Transport fuels/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('textbox', { name: 'Petrol' })).toBeNull()
    fireEvent.click(toggle)
    expect(screen.getByText(/result is marked partial/)).toBeTruthy()
    fireEvent.change(screen.getByRole('textbox', { name: 'Petrol' }), { target: { value: '20' } })
    expect(within(screen.getByRole('complementary', { name: 'Before you calculate' })).getByText('Saved, not calculated')).toBeTruthy()
  })

  it('prefills last inputs and compares the new result with the previous one', async () => {
    const previous = savedCalc(100, { electricity_kwh_per_month: 140, region: 'India' }, '2026-11-10T10:00:00Z')
    vi.mocked(api.history).mockResolvedValue({ items: [previous], limit: 1, offset: 0 })
    vi.mocked(api.calculate).mockResolvedValue(savedCalc(90, { electricity_kwh_per_month: 126, region: 'India' }))
    const setView = vi.fn()
    render(<Calculator setView={setView} />)

    fireEvent.click(await screen.findByRole('button', { name: /Use my last inputs/ }))
    expect((electricityInput() as HTMLInputElement).value).toBe('140')
    fireEvent.change(electricityInput(), { target: { value: '126' } })
    fireEvent.click(screen.getByRole('button', { name: /Calculate & save/ }))

    const hero = await screen.findByRole('region', { name: 'Monthly footprint result' })
    expect(hero.textContent).toContain('10.0% vs previous')
    fireEvent.click(screen.getByRole('button', { name: /Go to overview/ }))
    expect(setView).toHaveBeenCalledWith('dashboard')
  })

  it('shows calculator failures without leaving the form', async () => {
    vi.mocked(api.calculate).mockRejectedValue(new Error('Calculator is temporarily unavailable'))
    render(<Calculator setView={vi.fn()} />)
    fireEvent.change(electricityInput(), { target: { value: '100' } })
    fireEvent.click(screen.getByRole('button', { name: /Calculate & save/ }))
    expect((await screen.findByRole('alert')).textContent).toContain('temporarily unavailable')
    expect(electricityInput()).toBeTruthy()
  })
})
