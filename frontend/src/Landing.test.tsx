import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { FACTORS, Landing } from './Landing'
import factorsYaml from '../../backend/data/emission_factors/factors.yaml?raw'

vi.mock('./api', () => ({ api: { register: vi.fn(), login: vi.fn() }, refresh: vi.fn() }))

describe('landing page', () => {
  it('labels the preview as an example and shows no invented trend', () => {
    render(<Landing onAuth={vi.fn()} />)
    const preview = screen.getByRole('figure', { name: /Example result/ })
    expect(within(preview).getByText('EXAMPLE')).toBeTruthy()
    expect(within(preview).getByText(/149\.8/)).toBeTruthy() // 150 × 0.716 + 14.2 × 2.98463
    expect(within(preview).getByText(/Not calculated/)).toBeTruthy()
    expect(screen.queryByText(/vs\. baseline/)).toBeNull()
  })

  it('has the navigation targets the links point to', () => {
    const { container } = render(<Landing onAuth={vi.fn()} />)
    for (const id of ['how-it-works', 'measure', 'method', 'faq']) {
      expect(container.querySelector(`#${id}`)).not.toBeNull()
    }
    expect(screen.getByRole('heading', { name: 'Three steps, about two minutes.' })).toBeTruthy()
    expect(screen.getAllByText('Not yet calculated')).toHaveLength(2) // petrol + diesel
    expect(screen.getByRole('contentinfo')).toBeTruthy()
  })

  it('opens the sign-up dialog from the hero and closing call to action', () => {
    render(<Landing onAuth={vi.fn()} />)
    const ctas = screen.getAllByRole('button', { name: /Calculate my footprint/ })
    expect(ctas.length).toBe(2)
    fireEvent.click(ctas[1])
    expect(screen.getByRole('dialog', { name: 'Start with your baseline' })).toBeTruthy()
  })

  it('stays fully static and visible when motion is unavailable', () => {
    // jsdom has no IntersectionObserver/matchMedia, like a reduced-motion or no-JS-animation visitor.
    const { container } = render(<Landing onAuth={vi.fn()} />)
    expect(container.querySelector('.landing')?.classList.contains('motion-ok')).toBe(false)
    expect(within(screen.getByRole('figure', { name: /Example result/ })).getByText(/149\.8/)).toBeTruthy()
    expect([...container.querySelectorAll('.factor-number')].map((e) => e.textContent)).toEqual(['0.716', '2.98463'])
  })

  it('shows factor values that match the backend factor registry', () => {
    const yaml = factorsYaml
    const valueOf = (id: string) => Number(new RegExp(`id: ${id}[\\s\\S]*?\\n\\s+value: ([\\d.]+)`).exec(yaml)?.[1])
    expect(FACTORS.electricity.value).toBe(valueOf('electricity_grid_india_cea'))
    expect(FACTORS.lpg.value).toBe(valueOf('lpg_stationary_ipcc_2006'))
  })
})
