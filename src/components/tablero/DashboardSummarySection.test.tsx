import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import { getDashboardApi } from '../../services/dashboard'
import type { DashboardApi } from '../../services/dashboard.api'
import type { DashboardSummary } from '../../services/dashboard.types'
import { DashboardSummarySection } from './DashboardSummarySection'
import { MemoryRouter } from 'react-router-dom'

// The «Vencimientos próximos» panel links to Arribos, so the section needs a router
function renderSection() {
  return render(<MemoryRouter><DashboardSummarySection /></MemoryRouter>)
}

vi.mock('../../services/dashboard', () => ({ getDashboardApi: vi.fn() }))

const mockedGetDashboardApi = vi.mocked(getDashboardApi)

const summary: DashboardSummary = {
  indicators: {
    activeResources: 30,
    clients: 2,
    activeProjects: 4,
    internalClients: ['NPD-ADMINISTRACION'],
    dueIn30Days: 3,
    withoutClientRole: 7,
    withoutClientRolePercent: 23,
  },
  clients: [
    { id: '4', name: 'BLADEX', internal: false, resources: 24 },
    { id: '11', name: 'NPD-ADMINISTRACION', internal: true, resources: 2 },
  ],
  statuses: [],
  situations: [],
  roles: [],
  genders: [],
  upcomingEnds: [],
}

function mockSummary(value: DashboardSummary): DashboardApi {
  return { getSummary: async () => value }
}

afterEach(() => vi.resetAllMocks())

describe('DashboardSummarySection', () => {
  it('shows loading while the API selector is pending', () => {
    mockedGetDashboardApi.mockReturnValue(new Promise<DashboardApi>(() => {}))
    renderSection()

    expect(screen.getByRole('status')).toHaveTextContent('Cargando Tablero')
  })

  it('renders the KPI values, full client names, and no-project count', async () => {
    mockedGetDashboardApi.mockResolvedValue(mockSummary(summary))
    renderSection()

    expect(await screen.findByText('Recursos activos')).toBeInTheDocument()
    expect(screen.getByText('30')).toBeInTheDocument()
    expect(screen.getByText('en 2 clientes')).toBeInTheDocument()
    expect(screen.getByText('en 4 proyectos · 1 interno: NPD-ADMINISTRACION')).toBeInTheDocument()
    expect(screen.getByText('contratos, asignaciones y probatorias')).toBeInTheDocument()
    expect(screen.getByText('23 % de los recursos · revisar en el planner')).toBeInTheDocument()
    expect(screen.getByText('Activos con proyecto · cada colaborador está en un solo proyecto'))
      .toBeInTheDocument()
    expect(screen.getByText('4 sin proyecto')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /BLADEX: 24; NPD-ADMINISTRACION \(interno\): 2/ }))
      .toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Recursos por cliente' })
    expect(within(table).getByText('NPD-ADMINISTRACION')).toBeInTheDocument()
    expect(within(table).getByText('24')).toBeInTheDocument()
  })

  it('renders an empty dashboard as a successful response', async () => {
    const emptySummary: DashboardSummary = {
      indicators: {
        activeResources: 0,
        clients: 0,
        activeProjects: 0,
        internalClients: [],
        dueIn30Days: 0,
        withoutClientRole: 0,
        withoutClientRolePercent: 0,
      },
      clients: [],
      statuses: [],
      situations: [],
      roles: [],
      genders: [],
      upcomingEnds: [],
    }
    mockedGetDashboardApi.mockResolvedValue(mockSummary(emptySummary))
    renderSection()

    expect(await screen.findByText('No hay clientes con colaboradores.')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Recursos por cliente. No hay clientes con colaboradores.' }))
      .toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('shows a generic error and retries the request', async () => {
    mockedGetDashboardApi
      .mockRejectedValueOnce(new Error('Private backend failure'))
      .mockResolvedValueOnce(mockSummary(summary))
    renderSection()

    expect(await screen.findByText('No se pudo cargar el Tablero.')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por estado' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por situación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por rol' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))

    expect(await screen.findByText('en 4 proyectos · 1 interno: NPD-ADMINISTRACION')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recursos por estado' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recursos por situación' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Recursos por rol' })).toBeInTheDocument()
    expect(mockedGetDashboardApi).toHaveBeenCalledTimes(2)
  })

  it('shows a forbidden message without offering retry', async () => {
    mockedGetDashboardApi.mockResolvedValue({
      getSummary: async () => {
        throw new ApiRequestError({ status: 403, code: 'FORBIDDEN', detail: 'FORBIDDEN' })
      },
    })
    renderSection()

    expect(await screen.findByRole('alert')).toHaveTextContent('No tienes permiso para ver el Tablero')
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por estado' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por situación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recursos por rol' })).not.toBeInTheDocument()
  })

  it('shows the upcoming ends panel with the rows of the summary (SCRUM-261)', async () => {
    mockedGetDashboardApi.mockResolvedValue(mockSummary({
      ...summary,
      upcomingEnds: [{
        id: 'PROBATION_END-41',
        type: 'PROBATION_END',
        date: '2026-12-20',
        daysRemaining: 11,
        resource: { id: '41', employeeNumber: '1088', name: 'Iván Castrellón', clientRole: null },
        resourceCount: 1,
        client: 'TIGO',
        project: 'Tigo',
        leader: null,
        notice: { status: 'NONE', audience: null, stage: null, date: null },
      }],
    }))
    renderSection()

    const panel = await screen.findByRole('region', { name: /Vencimientos próximos/ })
    expect(within(panel).getByText('Iván Castrellón')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Ver todos en Arribos' })).toHaveAttribute('href', '/arribos-proximos')
  })
})
