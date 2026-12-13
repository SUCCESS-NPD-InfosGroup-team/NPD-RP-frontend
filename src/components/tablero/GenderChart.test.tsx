import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CategoryResources } from '../../services/dashboard.types'
import { GenderChart } from './GenderChart'
import { percentOf } from './genderChart.utils'

const genders: CategoryResources[] = [
  { code: 'F', label: 'Femenino', resources: 68 },
  { code: 'M', label: 'Masculino', resources: 90 },
  { code: 'NO_ESPECIFICADO', label: 'No especificado', resources: 3 },
]

describe('GenderChart', () => {
  it('shows each gender of the API with its count and percentage (CA-01)', () => {
    render(<GenderChart data={genders} />)

    expect(screen.getByRole('heading', { name: 'Distribución por género' })).toBeInTheDocument()
    expect(screen.getByText('Activos · solo totales')).toBeInTheDocument()
    expect(screen.getByRole('img', {
      name: 'Distribución por género: Femenino: 68 (42 %); Masculino: 90 (56 %); No especificado: 3 (2 %)',
    })).toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Distribución por género' })
    expect(within(table).getByRole('row', { name: 'Femenino 68 42 %' })).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: 'Masculino 90 56 %' })).toBeInTheDocument()
  })

  it('keeps the people without a gender as «No especificado» (CA-02)', () => {
    render(<GenderChart data={genders} />)

    const table = screen.getByRole('table', { name: 'Distribución por género' })
    expect(within(table).getByRole('row', { name: 'No especificado 3 2 %' })).toBeInTheDocument()
    expect(screen.getAllByText('No especificado')).not.toHaveLength(0)
    expect(screen.getByText('161')).toBeInTheDocument()
  })

  it('offers no action on the chart: aggregate data only (CA-03)', () => {
    render(<GenderChart data={genders} />)

    fireEvent.click(screen.getByRole('img', { name: /Distribución por género/ }))

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('shows the empty message when nobody is counted', () => {
    render(<GenderChart data={genders.map((gender) => ({ ...gender, resources: 0 }))} />)

    expect(screen.getByRole('img', { name: 'Distribución por género. Sin datos.' })).toHaveTextContent('Sin datos')
  })

  it('rounds the percentages and avoids dividing by zero', () => {
    expect(percentOf(1, 3)).toBe(33)
    expect(percentOf(1, 8)).toBe(13)
    expect(percentOf(0, 0)).toBe(0)
  })
})
