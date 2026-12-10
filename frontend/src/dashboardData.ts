import type { Calculation, CalculationResult, Category } from './api'

// Pure helpers behind the dashboard. Nothing here computes emissions: every number
// comes from a stored FastAPI result snapshot. These only select, compare and order.

export const CATEGORY_META = {
  electricity: { label: 'Electricity', scope: 'Scope 2 · indirect', color: '#5d9a80' },
  lpg: { label: 'LPG', scope: 'Scope 1 · direct', color: '#d19a4a' },
  petrol: { label: 'Petrol', scope: 'Scope 1 · direct', color: '#8a7fb0' },
  diesel: { label: 'Diesel', scope: 'Scope 1 · direct', color: '#7f8f99' },
} as const
export type CategoryKey = keyof typeof CATEGORY_META
export const CATEGORY_KEYS = Object.keys(CATEGORY_META) as CategoryKey[]

/** Emissions for a category, or null unless it was supplied and calculated. */
export function categoryEmissions(result: CalculationResult, key: CategoryKey): number | null {
  const category = result.categories[key]
  return category && category.status === 'calculated' && category.emissions_kg_co2 !== null ? category.emissions_kg_co2 : null
}

export function totalOf(item: Calculation): number {
  return item.result.total_emissions_kg_co2 ?? item.total_emissions_kg_co2
}

export type SeriesPoint = { id: string; createdAt: string; total: number; electricity: number | null; lpg: number | null }

/** History arrives newest first; charts read oldest first. */
export function buildSeries(items: Calculation[]): SeriesPoint[] {
  return [...items].reverse().map((item) => ({
    id: item.id,
    createdAt: item.created_at,
    total: totalOf(item),
    electricity: categoryEmissions(item.result, 'electricity'),
    lpg: categoryEmissions(item.result, 'lpg'),
  }))
}

export type Change = { delta: number; percent: number | null; direction: 'up' | 'down' | 'flat' }

/** Change from previous to current. Percent is null when the previous value was zero. */
export function compareValues(current: number | null, previous: number | null): Change | null {
  if (current === null || previous === null) return null
  const delta = current - previous
  const direction = Math.abs(delta) < 0.005 ? 'flat' : delta > 0 ? 'up' : 'down'
  return { delta, percent: previous > 0 ? (delta / previous) * 100 : null, direction }
}

export function calculatedKeys(result: CalculationResult): CategoryKey[] {
  return CATEGORY_KEYS.filter((key) => categoryEmissions(result, key) !== null)
}

/** Totals are only comparable when the same categories were calculated in both. */
export function sameCoverage(a: CalculationResult, b: CalculationResult): boolean {
  const left = calculatedKeys(a)
  const right = calculatedKeys(b)
  return left.length === right.length && left.every((key) => right.includes(key))
}

export type BreakdownRow = { key: CategoryKey; label: string; color: string; value: number; share: number }

export function breakdown(result: CalculationResult): BreakdownRow[] {
  const rows = calculatedKeys(result).map((key) => ({ key, label: CATEGORY_META[key].label, color: CATEGORY_META[key].color, value: categoryEmissions(result, key) as number }))
  const sum = rows.reduce((acc, row) => acc + row.value, 0)
  return rows.map((row) => ({ ...row, share: sum > 0 ? (row.value / sum) * 100 : 0 })).sort((a, b) => b.value - a.value)
}

export type CoverageRow = { key: CategoryKey; label: string; status: Category['status']; reason: string | null }

export function coverageRows(result: CalculationResult): CoverageRow[] {
  return CATEGORY_KEYS.map((key) => {
    const category = result.categories[key]
    const status = category?.status ?? (key in result.excluded_categories ? 'not_calculated' : 'not_provided')
    const reason = status === 'not_calculated' ? result.excluded_categories[key] ?? category?.reason ?? null : null
    return { key, label: CATEGORY_META[key].label, status, reason }
  })
}

/** A round axis maximum at or above `max` (1, 2 or 5 × 10ⁿ). */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1
  const magnitude = 10 ** Math.floor(Math.log10(max))
  const scaled = max / magnitude
  const step = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10
  return step * magnitude
}

export function formatKg(value: number, digits = 1): string {
  return value.toLocaleString(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function mediumDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { dateStyle: 'medium' })
}
