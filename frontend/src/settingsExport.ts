import type { Calculation } from './api'
import { categoryEmissions } from './dashboardData'

// Client-side export of the signed-in user's history. Data never leaves the browser
// except through the normal authenticated history API.

const EXPORT_PAGE = 100 // the API's maximum page size
const MAX_PAGES = 200

type FetchPage = (offset: number, limit: number) => Promise<{ items: Calculation[] }>

export async function fetchAllCalculations(fetchPage: FetchPage): Promise<Calculation[]> {
  const all: Calculation[] = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { items } = await fetchPage(page * EXPORT_PAGE, EXPORT_PAGE)
    all.push(...items)
    if (items.length < EXPORT_PAGE) return all
  }
  return all
}

const COLUMNS = [
  'created_at', 'calculation_id', 'region', 'calculation_status', 'total_is_partial', 'total_emissions_kg_co2',
  'electricity_kwh_per_month', 'lpg_kg_per_month', 'petrol_litres_per_month', 'diesel_litres_per_month',
  'electricity_kg_co2', 'lpg_kg_co2', 'indirect_scope2_kg_co2', 'direct_scope1_kg_co2', 'excluded_categories',
] as const

function cell(value: unknown): string {
  if (value === undefined || value === null) return ''
  const text = String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** One row per calculation. Blank cells mean "not provided"; 0 means a supplied zero. */
export function toCsv(items: Calculation[]): string {
  const rows = items.map((item) => [
    item.created_at, item.id, item.input.region ?? 'India', item.result.calculation_status, item.result.total_is_partial, item.result.total_emissions_kg_co2,
    item.input.electricity_kwh_per_month, item.input.lpg_kg_per_month, item.input.petrol_litres_per_month, item.input.diesel_litres_per_month,
    categoryEmissions(item.result, 'electricity'), categoryEmissions(item.result, 'lpg'),
    item.result.indirect_emissions_kg_co2, item.result.direct_emissions_kg_co2,
    Object.keys(item.result.excluded_categories).join('; '),
  ].map(cell).join(','))
  return [COLUMNS.join(','), ...rows].join('\r\n') + '\r\n'
}

export function toJson(items: Calculation[]): string {
  return JSON.stringify({ exported_at: new Date().toISOString(), unit: 'kgCO2/month', count: items.length, calculations: items }, null, 2)
}

export function exportFilename(ext: 'csv' | 'json', now = new Date()): string {
  const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return `carbonwise-history-${day}.${ext}`
}

export function downloadFile(filename: string, mime: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}
