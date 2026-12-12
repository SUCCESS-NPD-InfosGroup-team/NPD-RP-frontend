import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import type {
  TimelineEntry,
  TimelinePage,
  TimelineSummary,
} from '../../services/history.types'
import { CollaboratorTimelinePage } from './CollaboratorTimelinePage'

const mocks = vi.hoisted(() => ({
  getHistoryApi: vi.fn(),
  useAuth: vi.fn(),
  useResourceDetail: vi.fn(),
}))

vi.mock('../../services/history', () => ({ getHistoryApi: mocks.getHistoryApi }))
vi.mock('../../context/AuthContext', () => ({ useAuth: mocks.useAuth }))
vi.mock('../../hooks/useResourceDetail', () => ({ useResourceDetail: mocks.useResourceDetail }))

const entries: TimelineEntry[] = [
  {
    id: 8,
    type: 'EVALUATION',
    date: '2026-08-14',
    title: null,
    description: 'El cliente destaca la calidad del trabajo.',
    loggedBy: 'ricardo.him',
    loggedAt: '2026-08-14T15:02:11Z',
    evaluation: {
      kind: 'ADDITIONAL',
      talentReview: { id: 2, name: 'Cumple expectativas' },
      rating: 4,
      feedbackSource: 'Gerencia de QA',
    },
    incident: null,
    roleChange: null,
  },
  {
    id: 7,
    type: 'RECOGNITION',
    date: '2026-06-20',
    title: 'Reconocimiento del cliente',
    description: 'Reconoció su trabajo en producción.',
    loggedBy: 'maria.perez',
    loggedAt: '2026-06-21T11:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: null,
  },
  {
    id: 6,
    type: 'ROLE_CHANGE',
    date: '2026-03-02',
    title: null,
    description: null,
    loggedBy: 'maria.perez',
    loggedAt: '2026-03-02T15:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: {
      initial: false,
      previousRole: 'QA Funcional',
      newRole: 'QA Automation',
      previousLevel: 2,
      newLevel: 3,
      client: 'Caja de Ahorros',
      project: 'Banca en línea',
    },
  },
  {
    id: 5,
    type: 'INCIDENT',
    date: '2026-02-10',
    title: 'Ausencia sin aviso',
    description: 'Se acordó avisar al líder ante cualquier ausencia.',
    loggedBy: 'ricardo.him',
    loggedAt: '2026-02-11T09:30:00Z',
    evaluation: null,
    incident: { type: 'ATTENDANCE', severity: 'LOW' },
    roleChange: null,
  },
  {
    id: 4,
    type: 'INCIDENT',
    date: '2026-01-10',
    title: 'Incidente de ejemplo',
    description: null,
    loggedBy: 'ricardo.him',
    loggedAt: '2026-01-10T09:30:00Z',
    evaluation: null,
    incident: { type: null, severity: 'HIGH' },
    roleChange: null,
  },
  {
    id: 3,
    type: 'EVALUATION',
    date: '2025-01-28',
    title: null,
    description: 'Supera el periodo de prueba.',
    loggedBy: 'ricardo.him',
    loggedAt: '2025-01-28T15:00:00Z',
    evaluation: {
      kind: 'PROBATION',
      talentReview: { id: 2, name: 'Cumple expectativas' },
      rating: 3,
      feedbackSource: null,
    },
    incident: null,
    roleChange: null,
  },
  {
    id: 2,
    type: 'ROLE_CHANGE',
    date: '2024-11-04',
    title: null,
    description: null,
    loggedBy: 'system',
    loggedAt: '2024-11-04T05:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: {
      initial: true,
      previousRole: null,
      newRole: 'QA Funcional',
      previousLevel: null,
      newLevel: 2,
      client: null,
      project: null,
    },
  },
]

const timelineResponse: TimelinePage = {
  items: entries,
  page: { number: 1, size: 25, totalElements: 8, totalPages: 1 },
  range: { from: '2024-11-04', to: '2026-10-07' },
  counts: { all: 8, evaluation: 2, recognition: 1, incident: 2, roleChange: 2 },
}

const summary: TimelineSummary = {
  probationEvaluation: {
    done: true,
    dueDate: '2025-02-02',
    date: '2025-01-28',
    talentReview: { id: 2, name: 'Cumple expectativas' },
  },
  lastEvaluation: {
    date: '2026-08-14',
    kind: 'ADDITIONAL',
    talentReview: { id: 2, name: 'Cumple expectativas' },
    rating: 4,
  },
  evaluations: { total: 2, probation: 1, additional: 1 },
  recognitions: { total: 1, lastDate: '2026-06-20' },
  incidents: { total: 2, lastDate: '2026-02-10', lastSeverity: 'HIGH' },
  currentRole: {
    role: 'QA Automation',
    level: 3,
    since: '2026-03-02',
    previousLevel: 2,
    previousRole: 'QA Funcional',
  },
}

const emptyResponse: TimelinePage = {
  items: [],
  page: { number: 1, size: 25, totalElements: 0, totalPages: 1 },
  range: { from: '2026-05-10', to: '2026-10-07' },
  counts: { all: 0, evaluation: 0, recognition: 0, incident: 0, roleChange: 0 },
}

const resource = {
  name: 'Ana Torres',
  employeeNumber: '1045',
  level: 3,
  assignment: {
    clientRole: { name: 'QA Funcional' },
    client: { name: 'Caja de Ahorros' },
    leader: { name: 'Ricardo Him' },
  },
}

const resourceRow = {
  id: '7',
  nEmpleado: '#1045',
  nombre: 'Ana Torres',
  rol: 'QA Funcional',
  cliente: 'Caja de Ahorros',
  proyecto: 'Banca en línea',
  liderNPD: 'Ricardo Him',
  nivel: 'N3',
  estado: 'Activo',
  fechaInicio: '2026-01-01',
  fechaFin: '2026-12-31',
}

const listTimeline = vi.fn()
const getTimelineSummary = vi.fn()
const refetchResource = vi.fn()

function ReturnedResource() {
  const { state } = useLocation()
  const selectedResourceId = (state as { resource?: { id?: string } } | null)?.resource?.id
  return <output data-testid="returned-resource-id">{selectedResourceId}</output>
}

function renderPage(path = '/recursos/7/historial') {
  return render(
    <MemoryRouter initialEntries={[{ pathname: path, state: { resource: resourceRow } }]}>
      <Routes>
        <Route path="/recursos/:resourceId/historial" element={<CollaboratorTimelinePage />} />
        <Route path="/recursos" element={<ReturnedResource />} />
      </Routes>
    </MemoryRouter>,
  )
}

function apiError(status: number): ApiRequestError {
  return new ApiRequestError({
    status,
    code: status === 400 ? 'VALIDATION_FAILED' : 'REQUEST_FAILED',
    detail: status === 400 ? 'Rango de fechas inválido.' : 'Error del servidor.',
    errors: status === 400
      ? [{ field: 'to', code: 'CONFLICTING_VALUES', message: 'La fecha «Hasta» no puede ser anterior a «Desde».' }]
      : undefined,
  })
}

describe('CollaboratorTimelinePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listTimeline.mockResolvedValue(timelineResponse)
    getTimelineSummary.mockResolvedValue(summary)
    mocks.getHistoryApi.mockResolvedValue({ listTimeline, getTimelineSummary })
    mocks.useAuth.mockReturnValue({
      hasRole: vi.fn((role: string) => role === 'operations-administrator'),
    })
    mocks.useResourceDetail.mockReturnValue({
      resource,
      loading: false,
      error: undefined,
      refetch: refetchResource,
    })
  })

  it('shows the logged date in Colombia time, not UTC', async () => {
    listTimeline.mockResolvedValue({
      ...timelineResponse,
      items: [{ ...entries[0], date: '2026-12-11', loggedAt: '2026-12-12T00:30:00Z' }],
    })
    renderPage()

    expect(await screen.findByText('Registrado por ricardo.him · 11 dic 2026')).toBeInTheDocument()
    expect(screen.queryByText(/12 dic 2026/)).not.toBeInTheDocument()
  })

  it('renders entries by year with the full type-specific details and summary', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { name: 'Historial · Ana Torres' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Registrar entrada' })).toBeEnabled()
    expect(screen.getByRole('link', { name: 'Ana Torres #1045' })).toHaveAttribute('href', '/recursos')
    expect(screen.getByText('#1045 · QA Funcional · Nivel 3 · Caja de Ahorros · líder Ricardo Him')).toBeInTheDocument()
    expect(screen.getByLabelText('Desde')).toHaveValue('04/11/2024')
    expect(screen.getByLabelText('Hasta')).toHaveValue('07/10/2026')
    expect(screen.getByRole('heading', { name: '2026' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2025' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2024' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Evaluación adicional' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Evaluación de periodo de prueba' })).toBeInTheDocument()
    expect(screen.getAllByText('Talent Review')).toHaveLength(2)
    expect(screen.getByText('Gerencia de QA')).toBeInTheDocument()
    expect(screen.getByText('Reconocimiento del cliente')).toBeInTheDocument()
    expect(screen.getByText('Tipo')).toBeInTheDocument()
    expect(screen.getAllByText('Severidad')).toHaveLength(2)
    expect(screen.getByText('Asistencia')).toBeInTheDocument()
    expect(screen.queryByText('ATTENDANCE')).not.toBeInTheDocument()
    expect(screen.getByText('Baja')).toBeInTheDocument()
    expect(screen.queryByText('Leve')).not.toBeInTheDocument()
    expect(screen.getByText('Alta')).toBeInTheDocument()
    expect(screen.getByText('Rol QA Funcional → QA Automation · Nivel 2 → Nivel 3 · Caja de Ahorros · Banca en línea')).toBeInTheDocument()
    expect(screen.getAllByText(/Registrado por ricardo.him/)).toHaveLength(4)
    const initialRoleCard = screen.getByRole('button', { name: 'Ver detalle: Rol inicial' })
    expect(within(initialRoleCard).getByText('Rol')).toBeInTheDocument()
    expect(within(initialRoleCard).getByText('QA Funcional')).toBeInTheDocument()
    expect(within(initialRoleCard).getByText('Nivel')).toBeInTheDocument()
    expect(within(initialRoleCard).getByText('Nivel 2')).toBeInTheDocument()
    expect(within(initialRoleCard).getByText('rol inicial al contratar')).toBeInTheDocument()
    expect(within(initialRoleCard).getByText(
      'Automático al guardar el registro · cambio de sistema, 04 nov 2024 · no se puede editar',
    )).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle: Evaluación adicional' }))
    expect(screen.getByRole('button', { name: 'Ver detalle: Evaluación adicional' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('heading', { name: 'Resumen' })).toBeInTheDocument()
    expect(screen.getByText('Reconocimientos')).toBeInTheDocument()
    expect(screen.getByText('Incidentes')).toBeInTheDocument()
    expect(screen.getByText('Riesgo de rotación (IA)')).toBeInTheDocument()
    expect(screen.getByText('Próximamente. Se calculará con este historial.')).toBeInTheDocument()
    expect(getTimelineSummary).toHaveBeenCalledOnce()
  })

  it('disables the register-entry action for a collaborator on Baja', async () => {
    mocks.useResourceDetail.mockReturnValue({
      resource: { ...resource, status: { code: 'BAJA', label: 'Baja' } },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    renderPage()

    const button = await screen.findByRole('button', { name: 'Registrar entrada' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('title', 'No se pueden registrar entradas: el colaborador está de Baja.')
    expect(button).toHaveAccessibleDescription('No se pueden registrar entradas: el colaborador está de Baja.')
  })

  it.each(['customer-success', 'guest', 'npd-leader'])(
    'hides the register-entry action for %s',
    async (role) => {
      mocks.useAuth.mockReturnValue({
        hasRole: vi.fn((checkedRole: string) => checkedRole === 'operations-administrator' && role === checkedRole),
      })
      renderPage()

      await screen.findByRole('heading', { name: 'Historial · Ana Torres' })
      expect(screen.queryByRole('button', { name: 'Registrar entrada' })).not.toBeInTheDocument()
    },
  )

  it('returns to the selected resource detail from the breadcrumb', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Historial · Ana Torres' })

    fireEvent.click(screen.getByRole('link', { name: 'Ana Torres #1045' }))

    expect(screen.getByTestId('returned-resource-id')).toHaveTextContent('7')
  })

  it('combines type and range filters, resets pagination, and requests subsequent pages', async () => {
    const secondPage: TimelinePage = {
      ...timelineResponse,
      items: entries.slice(0, 1),
      page: { number: 2, size: 25, totalElements: 31, totalPages: 2 },
    }
    listTimeline.mockImplementation(async (_id: string, _filters: unknown, page: number) =>
      page === 2 ? secondPage : { ...timelineResponse, page: { ...timelineResponse.page, totalElements: 31, totalPages: 2 } })
    renderPage()

    await screen.findByRole('heading', { name: 'Historial · Ana Torres' })
    fireEvent.click(within(screen.getByRole('group', { name: 'Tipo de entrada' }))
      .getByRole('button', { name: /Incidente/ }))
    await waitFor(() => expect(listTimeline).toHaveBeenLastCalledWith('7', { type: 'INCIDENT', from: undefined, to: undefined }, 1))

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '01/01/2026' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '30/06/2026' } })
    await waitFor(() => expect(listTimeline).toHaveBeenLastCalledWith(
      '7',
      { type: 'INCIDENT', from: '2026-01-01', to: '2026-06-30' },
      1,
    ))

    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))
    await waitFor(() => expect(listTimeline).toHaveBeenLastCalledWith(
      '7',
      { type: 'INCIDENT', from: '2026-01-01', to: '2026-06-30' },
      2,
    ))
    expect(getTimelineSummary).toHaveBeenCalledOnce()
  })

  it('validates a reversed date range without requesting the invalid filter', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Historial · Ana Torres' })
    await waitFor(() => expect(listTimeline).toHaveBeenCalledOnce())
    const callsBeforeFilter = listTimeline.mock.calls.length

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '01/01/2027' } })
    fireEvent.change(screen.getByLabelText('Hasta'), { target: { value: '01/01/2026' } })

    expect(await screen.findByRole('alert')).toHaveTextContent('La fecha «Hasta» no puede ser anterior a «Desde».')
    await waitFor(() => expect(listTimeline).toHaveBeenCalledTimes(callsBeforeFilter + 1))
  })

  it('rejects incomplete dates without sending them as filters', async () => {
    renderPage()
    await screen.findByRole('heading', { name: 'Historial · Ana Torres' })
    await waitFor(() => expect(listTimeline).toHaveBeenCalledOnce())
    const callsBeforeFilter = listTimeline.mock.calls.length

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '12/03/20' } })

    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa una fecha válida en formato dd/mm/aaaa.')
    expect(listTimeline).toHaveBeenCalledTimes(callsBeforeFilter)
  })

  it('shows the probation warning, empty-evaluation guidance, and initial current-role label', async () => {
    getTimelineSummary.mockResolvedValue({
      ...summary,
      probationEvaluation: { ...summary.probationEvaluation, done: false },
      lastEvaluation: null,
      currentRole: {
        role: 'QA Funcional',
        level: 2,
        since: '2024-11-04',
        previousRole: null,
        previousLevel: null,
      },
    })
    renderPage()

    const pending = await screen.findByText('Pendiente · obligatoria')
    expect(pending).toHaveClass('is-warning')
    expect(screen.getByText('Después de la probatoria, las evaluaciones son opcionales')).toBeInTheDocument()
    expect(screen.getByText('Desde 04 nov 2024 · rol inicial')).toBeInTheDocument()
  })

  it('distinguishes an empty history from a filter with no results', async () => {
    listTimeline.mockResolvedValue(emptyResponse)
    renderPage('/recursos/999/historial')

    expect(await screen.findByText('Aún no hay historial')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Evaluación/ }))
    expect(await screen.findByText('No hay resultados para los filtros seleccionados')).toBeInTheDocument()
    expect(screen.queryByText('Aún no hay historial')).not.toBeInTheDocument()
  })

  it.each([
    [400, 'La fecha «Hasta» no puede ser anterior a «Desde».'],
    [401, 'Tu sesión expiró. Inicia sesión de nuevo e inténtalo otra vez.'],
    [403, 'No tienes permiso para consultar este historial.'],
    [404, 'No se encontró el recurso solicitado.'],
  ])('shows a retryable timeline error for HTTP %s', async (status, message) => {
    listTimeline.mockRejectedValueOnce(apiError(status)).mockResolvedValue(timelineResponse)
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(listTimeline).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('heading', { name: 'Evaluación adicional' })).toBeInTheDocument()
  })

  it('retries a summary error independently of timeline filters', async () => {
    getTimelineSummary.mockRejectedValueOnce(new Error('Summary unavailable')).mockResolvedValue(summary)
    renderPage()

    expect(await screen.findByText('Summary unavailable')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    await waitFor(() => expect(getTimelineSummary).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Riesgo de rotación (IA)')).toBeInTheDocument()
    expect(listTimeline).toHaveBeenCalledOnce()
  })

  it('shows a retry for an unavailable resource while keeping the timeline available', async () => {
    mocks.useResourceDetail.mockReturnValue({
      resource: undefined,
      loading: false,
      error: apiError(404),
      refetch: refetchResource,
    })
    listTimeline.mockResolvedValue({
      ...timelineResponse,
      items: [entries[0]],
      page: { ...timelineResponse.page, totalElements: 1, totalPages: 1 },
    })
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('No se encontró el recurso solicitado.')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetchResource).toHaveBeenCalledOnce()
    expect(await screen.findByRole('heading', { name: 'Evaluación adicional' })).toBeInTheDocument()
  })
})
