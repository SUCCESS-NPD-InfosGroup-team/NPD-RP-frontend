import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { ArrivalEvent } from '../../services/arrivals.types'
import { UpcomingEndsPanel } from './UpcomingEndsPanel'

function end(overrides: Partial<ArrivalEvent>): ArrivalEvent {
  return {
    id: 'ASSIGNMENT_END-1',
    type: 'ASSIGNMENT_END',
    date: '2026-12-29',
    daysRemaining: 20,
    resource: { id: '41', employeeNumber: '1045', name: 'Ana Torres', clientRole: 'QA Funcional' },
    resourceCount: 1,
    client: 'TIGO',
    project: 'Portal',
    leader: null,
    notice: { status: 'NONE', audience: null, stage: null, date: null },
    ...overrides,
  }
}

function renderPanel(ends: ArrivalEvent[]) {
  return render(<MemoryRouter><UpcomingEndsPanel ends={ends} /></MemoryRouter>)
}

describe('UpcomingEndsPanel', () => {
  it('lists each end with its type, days left and date, in the order received (CA-01, CA-02)', () => {
    renderPanel([
      end({ id: 'PROBATION_END-7', type: 'PROBATION_END', date: '2026-12-12', daysRemaining: 3, resource: { id: '7', employeeNumber: '1078', name: 'Iván Castrellón', clientRole: null } }),
      end({}),
    ])

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('Fin de probatoria')).toBeInTheDocument()
    expect(within(items[0]).getByText('Iván Castrellón')).toBeInTheDocument()
    expect(within(items[0]).getByText('D-3')).toHaveClass('upcoming-ends__days--urgent')
    expect(within(items[0]).getByLabelText('faltan 3 días')).toBeInTheDocument()
    expect(within(items[0]).getByText('12 dic 2026')).toHaveAttribute('datetime', '2026-12-12')
    expect(within(items[1]).getByText('Fin de asignación')).toBeInTheDocument()
    expect(within(items[1]).getByText('TIGO · Portal')).toBeInTheDocument()
    expect(within(items[1]).getByText('D-20')).not.toHaveClass('upcoming-ends__days--urgent')
    expect(screen.getByLabelText('2 vencimientos')).toHaveTextContent('2')
  })

  it('names a contract end by its project and team size', () => {
    renderPanel([
      end({ id: 'CONTRACT_END-22', type: 'CONTRACT_END', resource: null, resourceCount: 3, project: 'Bruma Digital', client: 'Bruma Foods', daysRemaining: 1 }),
      end({ id: 'CONTRACT_END-23', type: 'CONTRACT_END', resource: null, resourceCount: 1, project: null, client: null, daysRemaining: 0 }),
    ])

    const items = screen.getAllByRole('listitem')
    expect(within(items[0]).getByText('Fin de contrato')).toBeInTheDocument()
    expect(within(items[0]).getByText('Bruma Digital')).toBeInTheDocument()
    expect(within(items[0]).getByText('3 colaboradores · Bruma Foods')).toBeInTheDocument()
    expect(within(items[0]).getByLabelText('faltan 1 día')).toBeInTheDocument()
    expect(within(items[1]).getByText('Proyecto sin nombre')).toBeInTheDocument()
    expect(within(items[1]).getByText('1 colaborador')).toBeInTheDocument()
    expect(within(items[1]).getByLabelText('vence hoy')).toBeInTheDocument()
  })

  it('says when a person has no client', () => {
    renderPanel([end({ client: null, project: null })])
    expect(screen.getByText('Sin cliente')).toBeInTheDocument()
  })

  it('tells when nothing is due (CA-05)', () => {
    renderPanel([])

    expect(screen.getByText('Nada vence en los próximos 30 días.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByLabelText('0 vencimientos')).toBeInTheDocument()
  })

  it('keeps a long list inside a scrollable list (CA-06)', () => {
    renderPanel(Array.from({ length: 40 }, (_, index) => end({ id: `ASSIGNMENT_END-${index}`, daysRemaining: index % 31 })))

    const list = screen.getByRole('list', { name: 'Vencimientos ordenados por fecha' })
    expect(list).toHaveClass('upcoming-ends__list')
    expect(within(list).getAllByRole('listitem')).toHaveLength(40)
  })

  it('links to Arribos próximos (CA-07)', () => {
    renderPanel([])
    expect(screen.getByRole('link', { name: 'Ver todos en Arribos' })).toHaveAttribute('href', '/arribos-proximos')
  })
})
