import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BulkAssignmentCandidatesResponse } from '../../services/bulkAssignment.types'
import { bulkAssignmentApi } from '../../services/bulkAssignment.api'
import { useBulkAssign, type BulkAssignProject } from '../../hooks/useBulkAssign'
import { BulkAssignmentCandidatesStep } from './BulkAssignmentCandidatesStep'

vi.mock('../../services/bulkAssignment.api', () => ({
  bulkAssignmentApi: { getCandidates: vi.fn() },
}))

const project: BulkAssignProject = {
  id: 7,
  name: 'Core QA',
  client: { id: 4, name: 'Banco Mercantil' },
  teamSize: 2,
  contractEndDate: '2027-03-31',
}

function candidate(
  id: number,
  name: string,
  projectValue: BulkAssignmentCandidatesResponse['items'][number]['project'],
  status = { code: 'ACTIVO', label: 'Activo' },
) {
  return {
    id,
    employeeNumber: String(id),
    name,
    level: 2,
    clientRole: null,
    status,
    client: projectValue ? { id: 5, name: 'Cliente anterior' } : null,
    project: projectValue,
    version: 3,
  }
}

function response(
  items: BulkAssignmentCandidatesResponse['items'],
  page = 0,
  totalElements = items.length,
  totalPages = 1,
): BulkAssignmentCandidatesResponse {
  return {
    items,
    page: { number: page, size: 25, totalElements, totalPages },
    withoutProject: 1,
  }
}

function Harness() {
  const assignment = useBulkAssign()
  return <BulkAssignmentCandidatesStep project={project} assignment={assignment} />
}

const getCandidates = vi.mocked(bulkAssignmentApi.getCandidates)

describe('BulkAssignmentCandidatesStep', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCandidates.mockResolvedValue(response([]))
  })

  it('preserves backend order and prevents selecting Baja or current project members', async () => {
    getCandidates.mockResolvedValueOnce(response([
      candidate(1, 'Ana Sin Proyecto', null),
      candidate(4, 'Daniela Baja', null, { code: 'BAJA', label: 'Baja' }),
      candidate(2, 'Bruno Movible', { id: 8, name: 'Proyecto anterior' }),
      candidate(3, 'Carla Actual', { id: 7, name: 'Core QA' }),
    ], 0, 27, 2))
    render(<Harness />)

    await screen.findByText('Ana Sin Proyecto')
    const groups = screen.getAllByRole('heading', { level: 3 })
    expect(groups.map((heading) => heading.textContent)).toEqual([
      'Sin proyecto',
      'Cliente anterior · Proyecto anterior',
      'Cliente anterior · Core QA',
    ])
    expect(screen.getByRole('checkbox', { name: 'Seleccionar a Carla Actual' })).toBeDisabled()
    expect(screen.getByRole('checkbox', { name: 'Seleccionar a Daniela Baja' })).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar a Ana Sin Proyecto' }))
    expect(screen.getByText('Seleccionados (1)')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Seleccionar a Bruno Movible' })).toBeEnabled()
  })

  it('retains selection across pages and allows removing a selected person from another page', async () => {
    getCandidates.mockImplementation(async (_projectId, query) => (
      query.page === 0
        ? response([candidate(1, 'Ana Sin Proyecto', null)], 0, 26, 2)
        : response([candidate(26, 'Bruno Movible', { id: 8, name: 'Otro proyecto' })], 1, 26, 2)
    ))
    render(<Harness />)
    await screen.findByText('Ana Sin Proyecto')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar a Ana Sin Proyecto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))

    await screen.findByText('Bruno Movible')
    expect(screen.getByText('Seleccionados (1)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar a Ana Sin Proyecto de la selección' }))
    expect(screen.getByText('Seleccionados (0)')).toBeInTheDocument()
  })

  it('shows loading, empty, search-no-results, and retryable error states', async () => {
    let rejectRequest: (cause: Error) => void = () => undefined
    getCandidates.mockImplementationOnce(() => new Promise((_resolve, reject) => {
      rejectRequest = reject
    })).mockResolvedValueOnce(response([]))

    render(<Harness />)
    expect(screen.getByRole('status')).toHaveTextContent('Cargando colaboradores')
    await waitFor(() => expect(getCandidates).toHaveBeenCalledOnce())
    rejectRequest(new Error('offline'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los candidatos')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('No hay colaboradores disponibles para agregar.')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar colaboradores' }), {
      target: { value: 'sin coincidencia' },
    })
    expect(await screen.findByText('No hay colaboradores que coincidan con la búsqueda.')).toBeInTheDocument()
  })

  it('ignores a stale response after a newer search completes', async () => {
    let resolveFirst: (value: BulkAssignmentCandidatesResponse) => void = () => undefined
    let resolveSecond: (value: BulkAssignmentCandidatesResponse) => void = () => undefined
    getCandidates
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve }))
    render(<Harness />)
    await waitFor(() => expect(getCandidates).toHaveBeenCalledTimes(1))

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar colaboradores' }), {
      target: { value: 'nuevo' },
    })
    await waitFor(() => expect(getCandidates).toHaveBeenCalledTimes(2))
    resolveSecond(response([candidate(2, 'Resultado nuevo', null)]))
    expect(await screen.findByText('Resultado nuevo')).toBeInTheDocument()
    resolveFirst(response([candidate(1, 'Resultado antiguo', null)]))

    await waitFor(() => expect(screen.queryByText('Resultado antiguo')).not.toBeInTheDocument())
    expect(screen.getByText('Resultado nuevo')).toBeInTheDocument()
  })

  it('shows an empty state without candidates', async () => {
    getCandidates.mockResolvedValue(response([]))
    render(<Harness />)

    expect(await screen.findByText('No hay colaboradores disponibles para agregar.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Seleccionar colaboradores' }))
      .queryByRole('checkbox')).not.toBeInTheDocument()
  })
})
