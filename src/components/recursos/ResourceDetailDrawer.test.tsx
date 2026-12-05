import { fireEvent, render as testingRender, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { Recurso } from '../../types'
import { ResourceDetailDrawer } from './ResourceDetailDrawer'

const mockedUseAuth = vi.hoisted(() => vi.fn())
const mockedUseResourceDetail = vi.hoisted(() => vi.fn())
const mockedGetResourcesApi = vi.hoisted(() => vi.fn())

vi.mock('../../context/AuthContext', () => ({ useAuth: mockedUseAuth }))
vi.mock('../../hooks/useResourceDetail', () => ({ useResourceDetail: mockedUseResourceDetail }))
vi.mock('../../services/resources', () => ({ getResourcesApi: mockedGetResourcesApi }))

function render(ui: Parameters<typeof testingRender>[0]) {
  return testingRender(ui, { wrapper: MemoryRouter })
}

function CurrentPath() {
  const location = useLocation()
  return <output data-testid="current-path">{location.pathname}</output>
}

function CurrentResourceState() {
  const location = useLocation()
  const selectedResource = (location.state as { resource?: Recurso } | null)?.resource
  return <output data-testid="history-resource-id">{selectedResource?.id}</output>
}

const resource: Recurso = {
  id: '7',
  nEmpleado: '#1045',
  nombre: 'Ana Torres',
  rol: 'QA',
  cliente: 'BANESCO',
  proyecto: 'DEYEL',
  liderNPD: 'Lorena',
  nivel: 'N3',
  estado: 'Activo',
  fechaInicio: '2026-01-01',
  fechaFin: '2026-12-31',
}

const detail = {
  id: 7,
  employeeNumber: '1045',
  name: 'Ana Torres',
  email: 'ana@example.com',
  jobTitle: { id: 1, name: 'QA' },
  position: { id: 2, name: 'Analista' },
  level: 3,
  businessUnit: null,
  workMode: { id: 1, name: 'Remoto' },
  gender: null,
  talentReview: null,
  hireDate: '2026-01-03',
  probationEndDate: '2026-04-03',
  status: { code: 'ACTIVO' as const, label: 'Activo' },
  situation: { code: 'ASIGNADO' as const, label: 'Asignado' },
  assignment: {
    client: { id: 1, name: 'BANESCO' },
    project: { id: 2, name: 'DEYEL', contractEndDate: '2026-12-31' },
    leader: { id: 3, name: 'Lorena' },
    leaderEmployeeNumber: '631',
    clientRole: { id: 4, name: 'QA' },
    equipment: { id: 5, name: 'Laptop' },
    endDate: '2026-11-30',
    startDate: '2026-01-05',
    daysToEndDate: 15,
    indefinite: false,
    clientContactEmail: 'contact@example.com',
  },
  vacationMonth: 10,
  termination: null,
  fieldsToFix: [],
  version: 1,
  updatedAt: '2026-10-01T10:00:00Z',
  updatedBy: 'maria',
}

describe('ResourceDetailDrawer', () => {
  beforeEach(() => {
    mockedUseResourceDetail.mockReturnValue({ resource: detail, loading: false, error: undefined, refetch: vi.fn() })
    mockedUseAuth.mockReturnValue({ roles: ['guest'] })
  })

  it('opens with focus on close and closes with Escape', () => {
    const onClose = vi.fn()
    render(<ResourceDetailDrawer resource={resource} onClose={onClose} onEdit={vi.fn()} />)

    expect(screen.getByRole('button', { name: 'Cerrar detalle del recurso' })).toHaveFocus()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('closes when the overlay is clicked and shows the loading state', () => {
    mockedUseResourceDetail.mockReturnValue({ loading: true, error: undefined, refetch: vi.fn() })
    const onClose = vi.fn()
    render(<ResourceDetailDrawer resource={resource} onClose={onClose} onEdit={vi.fn()} />)

    expect(screen.getByLabelText('Cargando detalle')).toBeInTheDocument()
    fireEvent.click(document.querySelector('.resource-detail-drawer__backdrop') as HTMLElement)
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('shows only the actions allowed for the Operations administrator', () => {
    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    const onEdit = vi.fn()
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={onEdit} />)

    expect(screen.getByRole('button', { name: 'Historial' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Auditoría' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Historial' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('button', { name: 'Auditoría' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getByRole('button', { name: 'Editar registro' }).querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(Array.from(screen.getByRole('contentinfo').querySelectorAll('button'), (button) => button.textContent))
      .toEqual(['Editar registro', 'Historial', 'Auditoría'])
    fireEvent.click(screen.getByRole('button', { name: 'Editar registro' }))
    expect(onEdit).toHaveBeenCalledWith(resource)
  })

  it('navigates to the selected resource audit log', () => {
    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    testingRender(
      <MemoryRouter initialEntries={['/recursos']}>
        <ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />
        <CurrentPath />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Auditoría' }))

    expect(screen.getByTestId('current-path')).toHaveTextContent('/auditoria/7')
  })

  it('shows and opens collaborator history for Customer Success', () => {
    mockedUseAuth.mockReturnValue({ roles: ['customer-success'] })
    testingRender(
      <MemoryRouter initialEntries={['/recursos']}>
        <ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />
        <CurrentPath />
        <CurrentResourceState />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Historial' }))

    expect(screen.getByTestId('current-path')).toHaveTextContent('/recursos/7/historial')
    expect(screen.getByTestId('history-resource-id')).toHaveTextContent('7')
    expect(screen.queryByRole('button', { name: 'Editar registro' })).not.toBeInTheDocument()
  })

  it('does not show collaborator history to Guest', () => {
    mockedUseAuth.mockReturnValue({ roles: ['guest'] })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Historial' })).not.toBeInTheDocument()
  })

  it('renders the backend status label while the detail request is loading', () => {
    mockedUseResourceDetail.mockReturnValue({ loading: true, error: undefined, refetch: vi.fn() })
    const selectedResource = { ...resource }
    Reflect.set(selectedResource, 'estado', { code: 'ACTIVO', label: 'Activo' })

    render(<ResourceDetailDrawer resource={selectedResource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Activo')).toBeInTheDocument()
  })

  it('shows retry state and no actions for a guest', () => {
    const refetch = vi.fn()
    mockedUseResourceDetail.mockReturnValue({ loading: false, error: new Error('503'), refetch })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo cargar')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetch).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Editar registro' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Historial' })).not.toBeInTheDocument()
  })

  it('renders the current Figma section order and definition rows', () => {
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    const headings = screen.getAllByRole('heading').map((heading) => heading.textContent)
    expect(headings).toEqual(['Ana Torres', 'Proyecto', 'Contrato', 'Colaborador', 'Último cambio'])
    expect(screen.getByText('#1045 · Nivel 3 · Remoto')).toBeInTheDocument()
    expect(screen.getByText('En 15 días')).toBeInTheDocument()
    expect(screen.getByText('Lorena · cód. 631')).toBeInTheDocument()
    expect(screen.getByText('Equipo / laptop')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Asignación desde/ })).toBeInTheDocument()
    expect(screen.getByText('Fecha de inicio de contrato')).toBeInTheDocument()
    expect(screen.getByText('Día 90 de probatoria')).toBeInTheDocument()
    expect(screen.getByText('Fecha de inicio de contrato')).toBeInTheDocument()
    expect(screen.getByText('Puesto')).toBeInTheDocument()
    expect(screen.getByText('Modalidad laboral')).toBeInTheDocument()
    expect(screen.getAllByRole('term')).toHaveLength(16)
    expect(screen.getByText('OCT · calculado, cada año')).toBeInTheDocument()
    const probationDay = screen.getByText('Día 90 de probatoria').parentElement?.querySelector('dd')
    expect(probationDay?.textContent?.replace(/\s+/g, ' ').trim()).toBe('03 abr 2026 · calculado')
    expect(screen.getByText(/Fin de contrato/)).toBeInTheDocument()
  })

  it('draws the vertical today marker across the rail', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-13T12:00:00'))
    try {
      render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

      const marker = screen.getByRole('img', { name: /Asignación desde/ })
        .querySelector('.resource-detail-drawer__rail-today')
      expect(marker).toHaveAttribute('y1', '0')
      expect(marker).toHaveAttribute('y2', '26')
      expect(Number(marker?.getAttribute('x1'))).toBeGreaterThan(0)
      expect(screen.getByRole('img', { name: /Asignación desde/ }).querySelectorAll('line')).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('styles a pending confirmation and shows its warning without CA-05 actions', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
        assignment: { ...detail.assignment, daysToEndDate: -7 },
      },
      lastChange: null,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Pendiente de confirmación')).toHaveClass('ui-chip--danger')
    expect(screen.getByText('Venció hace 7 días')).toHaveClass('resource-detail-drawer__days-badge', 'is-overdue')
    expect(screen.getByText('BANESCO').closest('.resource-detail-drawer__project-card'))
      .toHaveClass('is-pending')
    expect(screen.getByText('Pendiente de confirmación.', { exact: false }).closest('[role="note"]'))
      .toHaveTextContent('La fecha final pasó y nadie la extendió. Confirma si sigue en el proyecto o quítalo.')
    expect(screen.getByRole('note').querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('button', { name: /Extender fecha final|Cambiar de proyecto|Quitar del proyecto/ }))
      .not.toBeInTheDocument()
  })

  it('shows end-date extension only to Operations administrators for pending assignments', () => {
    const pending = {
      ...detail,
      situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
      assignment: { ...detail.assignment, daysToEndDate: -7 },
    }
    mockedUseResourceDetail.mockReturnValue({
      resource: pending,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
      replaceResource: vi.fn(),
    })

    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    const { rerender } = render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByRole('button', { name: 'Extender fecha final' })).toBeInTheDocument()

    for (const role of ['customer-success', 'guest']) {
      mockedUseAuth.mockReturnValue({ roles: [role] })
      rerender(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
      expect(screen.queryByRole('button', { name: 'Extender fecha final' })).not.toBeInTheDocument()
    }

    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    for (const situation of ['ASIGNADO', 'SIN_PROYECTO'] as const) {
      mockedUseResourceDetail.mockReturnValue({
        resource: { ...pending, situation: { code: situation, label: situation }, assignment: situation === 'SIN_PROYECTO' ? null : pending.assignment },
        loading: false,
        error: undefined,
        refetch: vi.fn(),
        replaceResource: vi.fn(),
      })
      rerender(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
      expect(screen.queryByRole('button', { name: 'Extender fecha final' })).not.toBeInTheDocument()
    }
  })

  it('updates the detail and refreshes the roster after a successful extension', async () => {
    const updated = {
      ...detail,
      version: 2,
      situation: { code: 'ASIGNADO' as const, label: 'Asignado' },
      assignment: { ...detail.assignment, endDate: '2027-03-31', daysToEndDate: 100 },
    }
    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    mockedUseResourceDetail.mockImplementation(() => {
      const [current, replaceResource] = useState({
        ...detail,
        situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
        assignment: { ...detail.assignment, daysToEndDate: -7 },
      })
      return { resource: current, replaceResource, loading: false, error: undefined, refetch: vi.fn() }
    })
    mockedGetResourcesApi.mockResolvedValue({ extendEndDate: vi.fn().mockResolvedValue(updated) })
    const onEndDateExtended = vi.fn()
    render(
      <ResourceDetailDrawer
        resource={resource}
        onClose={vi.fn()}
        onEdit={vi.fn()}
        onEndDateExtended={onEndDateExtended}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Extender fecha final' }))
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('En 100 días')).toBeInTheDocument()
    expect(screen.getByText('31 mar 2027', { exact: false })).toBeInTheDocument()
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(onEndDateExtended).toHaveBeenCalledWith(updated)
  })

  it('removes a pending resource from the project and reports it', async () => {
    const removed = { ...detail, version: 2, status: { code: 'BAJA' as const, label: 'Baja' }, assignment: null }
    const replaceResource = vi.fn()
    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
        assignment: { ...detail.assignment, daysToEndDate: -7 },
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
      replaceResource,
    })
    const terminateResource = vi.fn().mockResolvedValue(removed)
    mockedGetResourcesApi.mockResolvedValue({
      getTerminationReasons: vi.fn().mockResolvedValue([{ id: 2, name: 'Renuncia' }]),
      terminateResource,
    })
    const onResourceRemoved = vi.fn()
    render(
      <ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} onResourceRemoved={onResourceRemoved} />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Quitar del proyecto' }))
    await screen.findByRole('option', { name: 'Renuncia' })
    fireEvent.change(screen.getByLabelText('Motivo de desvinculación *'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Fecha de desvinculación *'), { target: { value: '2026-12-04' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Quitar del proyecto' }).at(-1) as HTMLElement)

    await waitFor(() => expect(onResourceRemoved).toHaveBeenCalledWith(removed))
    expect(terminateResource).toHaveBeenCalledWith(7, { version: 1, termination: { date: '2026-12-04', reasonId: 2 } })
    expect(replaceResource).toHaveBeenCalledWith(removed)
  })

  it('hides «Quitar del proyecto» without edit permission or outside the pending state', () => {
    const pending = {
      ...detail,
      situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
    }
    mockedUseResourceDetail.mockReturnValue({ resource: pending, loading: false, error: undefined, refetch: vi.fn(), replaceResource: vi.fn() })

    mockedUseAuth.mockReturnValue({ roles: ['guest'] })
    const { rerender } = render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Quitar del proyecto' })).not.toBeInTheDocument()

    mockedUseAuth.mockReturnValue({ roles: ['operations-administrator'] })
    mockedUseResourceDetail.mockReturnValue({ resource: detail, loading: false, error: undefined, refetch: vi.fn(), replaceResource: vi.fn() })
    rerender(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Quitar del proyecto' })).not.toBeInTheDocument()
  })

  it('renders the no-project state', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: { ...detail, assignment: null },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Sin proyecto')).toBeInTheDocument()
    expect(screen.queryByRole('img', { name: /Asignación/ })).not.toBeInTheDocument()
  })

  it('renders assigned resources when the backend has no NPD lead for them', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        assignment: { ...detail.assignment, leader: null, leaderEmployeeNumber: null },
      },
      lastChange: null,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Líder NPD').parentElement).toHaveTextContent('No especificado')
  })

  it('renders imported termination data when either date or reason is missing', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        termination: { date: '2026-10-10', reason: null },
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    const { rerender } = render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Desvinculación').parentElement).toHaveTextContent('10 oct 2026')

    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        termination: { date: null, reason: { id: 1, name: 'Renuncia' } },
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    rerender(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Desvinculación').parentElement).toHaveTextContent('Renuncia')
  })

  it('renders the last change and formats changed dates', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: {
        action: 'UPDATE',
        actor: 'maria.perez',
        occurredAt: '2026-10-02T15:14:00Z',
        fields: [{
          field: 'assignment.endDate',
          label: 'Fecha final',
          oldValue: '2026-09-30',
          newValue: '2026-10-31',
        }],
      },
      lastChangeError: undefined,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Último cambio' })).toBeInTheDocument()
    const changeLine = document.querySelector('.resource-detail-drawer__last-change p')
    expect(changeLine?.textContent?.replace(/\s+/g, ' ')).toMatch(/maria\.perez cambió Fecha final de 30 sep 2026 a 31 oct 2026 · \d{2} oct 2026, \d{2}:\d{2}\./)
    expect(screen.getByText('Fecha final', { selector: 'strong' })).toBeInTheDocument()
  })

  it.each(['Indefinido', '', '   ', 'no-es-fecha', '2026-99-99'])('does not crash when a changed date holds %j', (value) => {
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: {
        action: 'UPDATE',
        actor: 'maria.perez',
        occurredAt: '2026-10-02T15:14:00Z',
        fields: [{ field: 'assignment.endDate', label: 'Fecha final', oldValue: '2026-09-30', newValue: value }],
      },
      lastChangeError: undefined,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    const changeLine = document.querySelector('.resource-detail-drawer__last-change p')
    expect(changeLine?.textContent).toContain('de 30 sep 2026 a ')
  })

  it('renders a created resource change with empty previous values', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: {
        action: 'CREATE',
        actor: 'maria.perez',
        occurredAt: '2026-10-02T15:14:00Z',
        fields: [{ field: 'name', label: 'Nombre', oldValue: null, newValue: 'Ana Torres' }],
      },
      lastChangeError: undefined,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText(/Registro creado/)).toBeInTheDocument()
  })

  it('shows the empty and independent error states for last change', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: null,
      lastChangeError: undefined,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    const { rerender } = render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
    expect(screen.getByText('Sin cambios registrados')).toBeInTheDocument()

    const refetch = vi.fn()
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: undefined,
      lastChangeError: new Error('503'),
      loading: false,
      error: undefined,
      refetch,
    })
    rerender(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetch).toHaveBeenCalledOnce()
  })

  it('shows the last-change loading state while the history request is pending', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: detail,
      lastChange: undefined,
      lastChangeError: undefined,
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Cargando cambios…')).toBeInTheDocument()
  })

  it('renders indefinite assignment and empty optional values', () => {
    mockedUseResourceDetail.mockReturnValue({
      resource: {
        ...detail,
        email: null,
        jobTitle: null,
        position: null,
        level: null,
        probationEndDate: null,
        vacationMonth: null,
        assignment: {
          ...detail.assignment,
          indefinite: true,
          endDate: null,
          daysToEndDate: null,
          leaderEmployeeNumber: null,
          clientRole: null,
          equipment: null,
          clientContactEmail: null,
          startDate: null,
          project: { ...detail.assignment.project, contractEndDate: null },
        },
      },
      loading: false,
      error: undefined,
      refetch: vi.fn(),
    })
    render(<ResourceDetailDrawer resource={resource} onClose={vi.fn()} onEdit={vi.fn()} />)

    expect(screen.getByText('Sin fecha final')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /sin fecha final/ })).toBeInTheDocument()
    expect(screen.getAllByText('—').length).toBeGreaterThan(0)
  })
})
