import type { CalculationInput } from './api'

// Form → request mapping for the calculator. Only unit conversions happen here
// (bill period, cylinder count → kg). Emission factors stay in the backend.

/** Standard Indian LPG cylinder sizes, in kg of gas. */
export const CYLINDER_SIZES = [
  { kg: 14.2, label: '14.2 kg · domestic' },
  { kg: 5, label: '5 kg · small' },
  { kg: 19, label: '19 kg · commercial' },
] as const

export type FieldKey = 'electricity' | 'lpg' | 'petrol' | 'diesel'
export type FormState = {
  electricity: string
  billMonths: 1 | 2
  lpgMode: 'kg' | 'cylinders'
  lpg: string
  lpgRefills: string
  cylinderKg: number
  petrol: string
  diesel: string
}

export const EMPTY_FORM: FormState = { electricity: '', billMonths: 1, lpgMode: 'kg', lpg: '', lpgRefills: '', cylinderKg: 14.2, petrol: '', diesel: '' }

export type Parsed = { kind: 'blank' } | { kind: 'invalid'; message: string } | { kind: 'value'; value: number }

export function parseAmount(raw: string): Parsed {
  const text = raw.trim()
  if (text === '') return { kind: 'blank' }
  const value = Number(text)
  if (!Number.isFinite(value)) return { kind: 'invalid', message: 'Enter a number, or leave this blank.' }
  if (value < 0) return { kind: 'invalid', message: 'Amounts can’t be negative.' }
  return { kind: 'value', value }
}

const round4 = (value: number) => Math.round(value * 1e4) / 1e4

function scale(parsed: Parsed, factor: number): Parsed {
  return parsed.kind === 'value' ? { kind: 'value', value: round4(parsed.value * factor) } : parsed
}

/** Monthly amount per activity after unit conversion. */
export function monthlyAmounts(form: FormState): Record<FieldKey, Parsed> {
  return {
    electricity: scale(parseAmount(form.electricity), 1 / form.billMonths),
    lpg: form.lpgMode === 'kg' ? parseAmount(form.lpg) : scale(parseAmount(form.lpgRefills), form.cylinderKg),
    petrol: parseAmount(form.petrol),
    diesel: parseAmount(form.diesel),
  }
}

const REQUEST_KEY: Record<FieldKey, keyof CalculationInput> = {
  electricity: 'electricity_kwh_per_month',
  lpg: 'lpg_kg_per_month',
  petrol: 'petrol_litres_per_month',
  diesel: 'diesel_litres_per_month',
}

export type BuildResult = { input: CalculationInput; errors: Partial<Record<FieldKey, string>>; supplied: number }

/** Blank stays omitted ("not provided"); an explicit 0 is sent as 0. */
export function buildInput(form: FormState): BuildResult {
  const input: CalculationInput = { region: 'India' }
  const errors: Partial<Record<FieldKey, string>> = {}
  let supplied = 0
  for (const [key, parsed] of Object.entries(monthlyAmounts(form)) as [FieldKey, Parsed][]) {
    if (parsed.kind === 'invalid') errors[key] = parsed.message
    else if (parsed.kind === 'value') { (input[REQUEST_KEY[key]] as number) = parsed.value; supplied += 1 }
  }
  return { input, errors, supplied }
}

/** Prefill from a saved input snapshot (always in monthly kWh / kg / litres). */
export function formFromInput(input: CalculationInput): FormState {
  const text = (value: number | undefined) => (value === undefined || value === null ? '' : String(value))
  return { ...EMPTY_FORM, electricity: text(input.electricity_kwh_per_month), lpg: text(input.lpg_kg_per_month), petrol: text(input.petrol_litres_per_month), diesel: text(input.diesel_litres_per_month) }
}

export type PreviewStatus = 'calculate' | 'zero' | 'blank' | 'pending' | 'invalid'

/** What will happen to each category if submitted now. Petrol/diesel factors are unresolved. */
export function previewStatus(key: FieldKey, parsed: Parsed): PreviewStatus {
  if (parsed.kind === 'invalid') return 'invalid'
  if (parsed.kind === 'blank') return 'blank'
  if (key === 'petrol' || key === 'diesel') return 'pending'
  return parsed.value === 0 ? 'zero' : 'calculate'
}
