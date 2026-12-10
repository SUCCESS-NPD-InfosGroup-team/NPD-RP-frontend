import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { projectDetailApi } from '../../services/projectDetail.api'
import { BulkAssignmentApiError, bulkAssignmentApi } from '../../services/bulkAssignment.api'
import { ApiRequestError } from '../../services/projects.types'
import { ProjectDetailPage } from './ProjectDetailPage'

vi.mock('../../services/projectDetail.api', () => ({
  projectDetailApi: {
    getProject: vi.fn(),
    getMembers: vi.fn(),
    updateProject: vi.fn(),
    deactivateProject: vi.fn(),
    reactivateProject: vi.fn(),
  },
}))
vi.mock('../../services/bulkAssignment.api', () => ({
  bulkAssignmentApi: { removeMembers: vi.fn() },
  BulkAssignmentApiError: class extends Error {
    readonly status: number

    constructor(status: number) {
      super('Removal failed')
      this.status = status
    }
  },
}))
vi.mock('../../components/recursos/BulkAssignmentPanel', () => ({
  BulkAssignmentPanel: ({
    open,
    fixedProject,
  }: {
    open: boolean
    fixedProject: { id: number; name: string }
  }) => open
    ? <div role="dialog" aria-label="Agregar colaboradores a proyecto fijado">{`${fixedProject.id} · ${fixedProject.name}`}</div>
    : null,
}))
const authMocks = vi.hoisted(() => ({ roles: ['guest'] as string[] }))
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ roles: authMocks.roles }),
}))

const exportMocks = vi.hoisted(() => ({
  downloadExcel: vi.fn(),
  spreadsheetFileName: vi.fn(() => 'Equipo_proyecto_8_2026-11-26.xlsx'),
}))

vi.mock('../../utils/spreadsheetExport', () => exportMocks)

const mockedProjectDetailApi = vi.mocked(projectDetailApi)
const mockedBulkAssignmentApi = vi.mocked(bulkAssignmentApi)
const project = {
  id: 8,
  name: 'Caja de Ahorros',
  client: { id: 5, name: 'CAJA DE AHORROS', isInternal: false },
  active: true,
  startDate: '2024-10-01',
  contractEndDate: '2026-12-31',
  daysToContractEnd: 18,
  teamSize: 1,
  pendingConfirmation: 1,
  indefiniteCount: 0,
  nextAssignmentEnd: '2026-12-31',
  leads: [{ id: 12, name: 'Ricardo Him' }],
  version: 3,
  updatedAt: '2026-11-25T18:30:00Z',
}
const member = {
  id: 31,
  employeeNumber: '987',
  name: 'José Samudio',
  level: 3,
  clientRole: null,
  leader: null,
  status: { code: 'LICENCIA' as const, label: 'Licencia' },
  situation: { code: 'PENDIENTE_CONFIRMACION' as const, label: 'Pendiente de confirmación' },
  assignmentStart: '2024-11-01',
  assignmentEnd: '2026-11-20',
  indefinite: false,
  daysToAssignmentEnd: -6,
  version: 2,
  equipmentProvider: 'Cliente',
  clientContactEmail: 'contacto@caja.com',
}
const assignedMember = {
  ...member,
  id: 32,
  employeeNumber: '1042',
  name: 'Ana Ríos',
  level: 2,
  clientRole: 'Analista',
  leader: { id: 15, name: 'María Díaz' },
  status: { code: 'ACTIVO' as const, label: 'Activo' },
  situation: { code: 'ASIGNADO' as const, label: 'Asignado' },
  assignmentStart: '2026-09-01',
  assignmentEnd: '2026-12-31',
  daysToAssignmentEnd: 35,
  equipmentProvider: null,
  clientContactEmail: null,
}

function renderProjectDetail() {
  return render(
    <MemoryRouter initialEntries={['/proyectos/8']}>
      <Routes>
        <Route path="/proyectos/:projectId" element={<ProjectDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('ProjectDetailPage', () => {
  beforeEach(() => {
    mockedProjectDetailApi.getProject.mockReset()
    mockedProjectDetailApi.getMembers.mockReset()
    mockedProjectDetailApi.reactivateProject.mockReset()
    mockedBulkAssignmentApi.removeMembers.mockReset()
    authMocks.roles = ['guest']
    mockedProjectDetailApi.getProject.mockResolvedValue(project)
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [member], total: 1 })
    mockedBulkAssignmentApi.removeMembers.mockResolvedValue({
      project: { id: project.id, name: project.name },
      removed: 1,
      members: [{ id: member.id, name: member.name, version: member.version + 1 }],
    })
    exportMocks.downloadExcel.mockReset()
    exportMocks.downloadExcel.mockResolvedValue(undefined)
    exportMocks.spreadsheetFileName.mockClear()
  })

  it('renders the project summary and ordered member columns from the contract', async () => {
    authMocks.roles = ['operations-administrator']
    renderProjectDetail()

    expect(await screen.findByRole('heading', { name: 'Caja de Ahorros' })).toBeInTheDocument()
    const summary = screen.getByRole('region', { name: 'Resumen del proyecto' })
    expect(within(summary).getByText('31 dic 2026')).toBeInTheDocument()
    expect(within(summary).getByText('D-18')).toHaveClass('project-detail__summary-note-days')
    expect(within(summary).getByText('fecha final vencida sin extender'))
      .toHaveClass('project-detail__summary-note--danger')

    const table = screen.getByRole('table', { name: 'Equipo del proyecto' })
    const headers = within(table).getAllByRole('columnheader')
    expect(headers.map((header) => header.textContent)).toEqual([
      'Seleccionar',
      'COLABORADOR',
      'ROL EN CLIENTE',
      'LÍDER NPD',
      'FECHA FINAL',
      'SITUACIÓN',
      'EQUIPO',
      'CONTACTO POR CLIENTE',
      'Acciones',
    ])

    const row = within(table).getByRole('row', { name: /José Samudio/ })
    expect(within(row).getByText('José Samudio')).toHaveClass('project-detail__member-name')
    expect(within(row).getByText('#987 · Nivel 3')).toBeInTheDocument()
    expect(within(row).getByText('Sin rol')).toBeInTheDocument()
    expect(within(row).getByText('Vencido · 6 días')).toHaveClass('project-detail__days--danger')
    expect(within(row).getByText('Licencia')).toHaveClass('project-detail__chip--status-licencia')
    expect(within(row).queryByText('Activo')).not.toBeInTheDocument()
    expect(within(row).getByText('Pendiente de confirmación')).toHaveClass(
      'project-detail__chip--situation-pendiente_confirmacion',
    )
    expect(within(row).getByText('Cliente')).toBeInTheDocument()
    expect(within(row).getByText('contacto@caja.com')).toHaveAttribute('title', 'contacto@caja.com')
    expect(within(row).getAllByText('—')).toHaveLength(1)
  })

  it('shows a dash when a member has no equipment provider or client contact', async () => {
    mockedProjectDetailApi.getProject.mockResolvedValue({ ...project, teamSize: 2 })
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [member, assignedMember], total: 2 })

    renderProjectDetail()

    const table = await screen.findByRole('table', { name: 'Equipo del proyecto' })
    const rowWithoutEquipmentOrContact = within(table).getByRole('row', { name: /Ana Ríos/ })
    expect(within(rowWithoutEquipmentOrContact).getAllByText('—')).toHaveLength(2)
  })

  it('exports loaded team fields to an Excel spreadsheet from the frontend', async () => {
    mockedProjectDetailApi.getMembers.mockResolvedValue({
      items: [member, assignedMember],
      total: 2,
    })

    renderProjectDetail()
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar equipo' }))

    await waitFor(() => expect(exportMocks.downloadExcel).toHaveBeenCalledOnce())
    expect(exportMocks.spreadsheetFileName).toHaveBeenCalledWith('Equipo_proyecto_8')
    expect(exportMocks.downloadExcel).toHaveBeenCalledWith([
      {
        Cliente: 'CAJA DE AHORROS',
        Proyecto: 'Caja de Ahorros',
        'N.º colaborador': '987',
        Colaborador: 'José Samudio',
        Nivel: 3,
        'Rol en cliente': 'Sin rol',
        'Líder NPD': '',
        Estado: 'Licencia',
        Situación: 'Pendiente de confirmación',
        'Inicio de asignación': '2024-11-01',
        'Fin de asignación': '2026-11-20',
        Indefinida: 'No',
        'Días al fin de asignación': -6,
        Equipo: 'Cliente',
        'Contacto por cliente': 'contacto@caja.com',
      },
      {
        Cliente: 'CAJA DE AHORROS',
        Proyecto: 'Caja de Ahorros',
        'N.º colaborador': '1042',
        Colaborador: 'Ana Ríos',
        Nivel: 2,
        'Rol en cliente': 'Analista',
        'Líder NPD': 'María Díaz',
        Estado: 'Activo',
        Situación: 'Asignado',
        'Inicio de asignación': '2026-09-01',
        'Fin de asignación': '2026-12-31',
        Indefinida: 'No',
        'Días al fin de asignación': 35,
        Equipo: '',
        'Contacto por cliente': '',
      },
    ], 'Equipo_proyecto_8_2026-11-26.xlsx', 'Equipo')
  })

  it('shows an error when frontend team export fails', async () => {
    exportMocks.downloadExcel.mockRejectedValue(new Error('Export failed'))

    renderProjectDetail()
    fireEvent.click(await screen.findByRole('button', { name: 'Exportar equipo' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo exportar el equipo. Intenta de nuevo.',
    )
  })

  it('reactivates an inactive project for Operations administrators', async () => {
    authMocks.roles = ['operations-administrator']
    const inactiveProject = { ...project, active: false, teamSize: 0 }
    const activeProject = { ...project, active: true, teamSize: 0, version: 4 }
    mockedProjectDetailApi.getProject
      .mockResolvedValueOnce(inactiveProject)
      .mockResolvedValue(activeProject)
    mockedProjectDetailApi.reactivateProject.mockResolvedValue(activeProject)

    renderProjectDetail()
    fireEvent.click(await screen.findByRole('button', { name: 'Reactivar proyecto' }))

    await waitFor(() => expect(mockedProjectDetailApi.reactivateProject).toHaveBeenCalledWith('8', 3))
    expect(await screen.findByRole('button', { name: /Editar proyecto/ })).toBeInTheDocument()
  })

  it('toggles row selection and keeps the batch action disabled', async () => {
    authMocks.roles = ['operations-administrator']
    mockedProjectDetailApi.getProject.mockResolvedValue({ ...project, teamSize: 2 })
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [member, assignedMember], total: 2 })

    renderProjectDetail()

    const selectAll = await screen.findByRole('checkbox', { name: 'Seleccionar todos los colaboradores' })
    const selectAna = screen.getByRole('checkbox', { name: 'Seleccionar a Ana Ríos' })
    fireEvent.click(selectAna)

    expect(selectAll).toBePartiallyChecked()
    expect(screen.getByRole('button', { name: 'Editar en bloque' })).toBeDisabled()

    fireEvent.click(selectAll)
    expect(selectAll).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Seleccionar a José Samudio' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Editar en bloque' })).toBeDisabled()
  })

  it('renders assigned and active chips without showing an Activo chip', async () => {
    mockedProjectDetailApi.getProject.mockResolvedValue({ ...project, teamSize: 2 })
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [member, assignedMember], total: 2 })

    renderProjectDetail()

    const row = await screen.findByRole('row', { name: /Ana Ríos/ })
    expect(within(row).getByText('#1042 · Nivel 2')).toBeInTheDocument()
    expect(within(row).getByText('Asignado')).toHaveClass('project-detail__chip--situation-asignado')
    expect(within(row).queryByText('Activo')).not.toBeInTheDocument()
    expect(within(row).queryByText('Licencia')).not.toBeInTheDocument()
  })

  it('shows timeline labels, contract alerts, and overdue confirmations', async () => {
    const overduePending = {
      ...member,
      assignmentStart: '2026-11-13',
      assignmentEnd: '2026-09-30',
      daysToAssignmentEnd: -57,
    }
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [overduePending, assignedMember], total: 2 })

    renderProjectDetail()

    expect(await screen.findByText('Fin de contrato 31 dic')).toBeInTheDocument()
    expect(screen.getByText('Venció 30 sep · confirmar')).toBeInTheDocument()
    expect(screen.getByTitle('desde nov 2026 · 30 sep 2026')).toHaveTextContent('13 nov')
    expect(screen.getByTestId('timeline-alert-project-30')).toBeInTheDocument()
    expect(screen.getByTestId('timeline-alert-project-15')).toBeInTheDocument()
    expect(screen.queryByTestId(`timeline-alert-${overduePending.id}-30`)).not.toBeInTheDocument()
    expect(screen.queryByTestId(`timeline-alert-${overduePending.id}-15`)).not.toBeInTheDocument()
    expect(screen.getByTestId('timeline-end-32')).toHaveTextContent('31 dic')
    expect(screen.getByTestId('timeline-end-32').getAttribute('style')).toContain('%')
    expect(screen.getByTestId('timeline-end-32').getAttribute('style')).toContain('+ 12px')
  })

  it('uses the same start-date labels and minimum rail width as resources', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 10, 26, 12))

    try {
      const shortAssignment = {
        ...member,
        id: 34,
        name: 'Short assignment',
        assignmentStart: '2026-11-13',
        assignmentEnd: '2026-11-15',
        daysToAssignmentEnd: -11,
      }
      const longAssignment = {
        ...assignedMember,
        id: 35,
        name: 'Long assignment',
        assignmentStart: '2026-11-13',
        assignmentEnd: '2026-12-31',
      }
      mockedProjectDetailApi.getMembers.mockResolvedValue({
        items: [shortAssignment, longAssignment],
        total: 2,
      })

      renderProjectDetail()
      await act(async () => {
        await vi.runOnlyPendingTimersAsync()
      })

      const shortBar = screen.getByTitle('desde nov 2026 · 15 nov 2026')
      expect(shortBar).toHaveTextContent('13 nov')
      expect(shortBar.style.width).toBe('1.5%')
      const pendingLabel = screen.getByText('Venció 15 nov · confirmar')
      const barEnd = Number.parseFloat(shortBar.style.left) + Number.parseFloat(shortBar.style.width)
      const pendingLabelPosition = pendingLabel.style.left.match(/^calc\(([\d.]+)% \+ 6px\)$/)
      expect(pendingLabelPosition).not.toBeNull()
      expect(Number(pendingLabelPosition?.[1])).toBeCloseTo(barEnd, 2)
      expect(screen.queryByTestId('timeline-alert-34-30')).not.toBeInTheDocument()
      expect(screen.queryByTestId('timeline-alert-34-15')).not.toBeInTheDocument()
      expect(screen.getByTitle('desde nov 2026 · 31 dic 2026')).toHaveTextContent('13 nov')
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the contract row without a date and extends indefinite assignments to the track end', async () => {
    const indefiniteMember = {
      ...assignedMember,
      id: 33,
      name: 'Carlos Gómez',
      assignmentEnd: null,
      indefinite: true,
      daysToAssignmentEnd: null,
    }
    mockedProjectDetailApi.getProject.mockResolvedValue({
      ...project,
      contractEndDate: null,
      daysToContractEnd: null,
    })
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [indefiniteMember], total: 1 })

    renderProjectDetail()

    expect(await screen.findByText('CONTRATO CAJA DE AHORROS')).toBeInTheDocument()
    expect(screen.getByText('Sin fecha de fin')).toBeInTheDocument()
    expect(screen.queryByText(/^Fin de contrato/)).not.toBeInTheDocument()
    expect(screen.getByTestId('timeline-indefinite-33').style.left).toBe('100%')
  })

  it('positions month and today marks using the seven-month day scale', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 9, 7, 12))

    try {
      const { container } = renderProjectDetail()
      await act(async () => {
        await vi.runOnlyPendingTimersAsync()
      })

      const monthDays = [0, 30, 61, 91, 122, 153, 181]
      const monthWidths = [30, 31, 30, 31, 31, 28, 31]
      const months = [
        '2026-09-01',
        '2026-10-01',
        '2026-11-01',
        '2026-12-01',
        '2027-01-01',
        '2027-02-01',
        '2027-03-01',
      ]
      const percentPerDay = 100 / 212

      months.forEach((month, index) => {
        const element = container.querySelector<HTMLElement>(`[data-month-start="${month}"]`)
        expect(element).not.toBeNull()
        expect(element?.style.left).toContain('%')
        expect(element?.style.width).toContain('%')
        expect(Number.parseFloat(element?.style.left ?? ''))
          .toBeCloseTo(monthDays[index] * percentPerDay, 6)
        expect(Number.parseFloat(element?.style.width ?? ''))
          .toBeCloseTo(monthWidths[index] * percentPerDay, 6)
      })

      const todayMarker = screen.getByTestId('timeline-today-marker')
      expect(todayMarker.style.left).toContain('%')
      expect(Number.parseFloat(todayMarker.style.left))
        .toBeCloseTo(36 * percentPerDay, 6)
    } finally {
      vi.useRealTimers()
    }
  })

  it('shows the empty-team mockup for an empty members response', async () => {
    mockedProjectDetailApi.getProject.mockResolvedValue({ ...project, teamSize: 0 })
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [], total: 0 })

    renderProjectDetail()

    expect(await screen.findByText('Este proyecto todavía no tiene equipo')).toBeInTheDocument()
    screen.getAllByRole('button', { name: 'Registrar colaborador nuevo' })
      .forEach((button) => expect(button).toBeDisabled())
    expect(screen.queryByRole('button', { name: 'Agregar colaboradores' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar equipo' })).toBeDisabled()
    expect(screen.queryByRole('table', { name: 'Equipo del proyecto' })).not.toBeInTheDocument()
  })

  it('lets Operations administrators open the fixed-project assignment from the header and empty state', async () => {
    authMocks.roles = ['operations-administrator']
    mockedProjectDetailApi.getMembers.mockResolvedValue({ items: [], total: 0 })
    mockedProjectDetailApi.getProject.mockResolvedValue({ ...project, teamSize: 0 })

    renderProjectDetail()
    await screen.findByText('Este proyecto todavía no tiene equipo')
    const addButtons = screen.getAllByRole('button', { name: 'Agregar colaboradores' })
    expect(addButtons).toHaveLength(2)

    fireEvent.click(addButtons[0])

    expect(screen.getByRole('dialog', { name: 'Agregar colaboradores a proyecto fijado' }))
      .toHaveTextContent('8 · Caja de Ahorros')
  })

  it('shows the 404 state separately', async () => {
    mockedProjectDetailApi.getProject.mockRejectedValue(new ApiRequestError({
      status: 404,
      code: 'NOT_FOUND',
      detail: 'No existe el proyecto.',
    }))

    renderProjectDetail()

    expect(await screen.findByRole('heading', { name: 'No existe el proyecto' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Volver a Proyectos' })).toHaveAttribute('href', '/proyectos')
  })

  it('allows retrying a failed request', async () => {
    mockedProjectDetailApi.getProject
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(project)

    renderProjectDetail()

    const retry = await screen.findByRole('button', { name: 'Reintentar' })
    fireEvent.click(retry)

    await waitFor(() => expect(mockedProjectDetailApi.getProject).toHaveBeenCalledTimes(2))
    expect(await screen.findByRole('heading', { name: 'Caja de Ahorros' })).toBeInTheDocument()
  })

  it('navigates to /recursos/:id/editar with project context when clicking Editar on a member (CA-09)', async () => {
    authMocks.roles = ['operations-administrator']
    render(
      <MemoryRouter initialEntries={['/proyectos/8']}>
        <Routes>
          <Route path="/proyectos/:projectId" element={<ProjectDetailPage />} />
          <Route path="/recursos/:resourceId/editar" element={<h1>Editar miembro</h1>} />
        </Routes>
      </MemoryRouter>,
    )

    const row = await screen.findByRole('row', { name: /José Samudio/ })
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }))

    expect(await screen.findByRole('heading', { name: 'Editar miembro' })).toBeInTheDocument()
  })

  it.each(['customer-success', 'guest'])('hides member edit actions for %s', async (role) => {
    authMocks.roles = [role]
    renderProjectDetail()

    const row = await screen.findByRole('row', { name: /José Samudio/ })
    expect(within(row).queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument()
  })

  it('removes a selected team member only after confirmation and refreshes the project', async () => {
    authMocks.roles = ['operations-administrator']
    renderProjectDetail()

    const row = await screen.findByRole('row', { name: /José Samudio/ })
    expect(within(row).queryByRole('button', { name: 'Quitar del proyecto' })).not.toBeInTheDocument()
    fireEvent.click(within(row).getByRole('checkbox', { name: 'Seleccionar a José Samudio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quitar 1 colaborador' }))

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a José Samudio del proyecto?' })
    expect(within(dialog).getByText(/Su líder, rol y fecha final se borran/)).toBeInTheDocument()
    expect(within(dialog).getByText('José Samudio · Caja de Ahorros')).toBeInTheDocument()
    expect(within(dialog).getByText('El cambio queda en la auditoría con el valor anterior.')).toBeInTheDocument()
    expect(mockedBulkAssignmentApi.removeMembers).not.toHaveBeenCalled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar del proyecto' }))

    await waitFor(() => expect(mockedBulkAssignmentApi.removeMembers).toHaveBeenCalledWith(8, {
      members: [{ employeeId: member.id, version: member.version }],
    }))
    await waitFor(() => expect(mockedProjectDetailApi.getMembers).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog', { name: '¿Quitar a José Samudio del proyecto?' })).not.toBeInTheDocument()
  })

  it('hides removal controls and row selection from non-Operations roles', async () => {
    authMocks.roles = ['guest']
    renderProjectDetail()

    await screen.findByRole('row', { name: /José Samudio/ })
    expect(screen.queryByRole('button', { name: 'Quitar del proyecto' })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /Seleccionar/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Quitar \d+ colaborador/ })).not.toBeInTheDocument()
  })

  it('keeps a concurrent-removal error visible and reloads the team after closing', async () => {
    authMocks.roles = ['operations-administrator']
    mockedBulkAssignmentApi.removeMembers.mockRejectedValueOnce(new BulkAssignmentApiError(409))
    renderProjectDetail()

    const row = await screen.findByRole('row', { name: /José Samudio/ })
    fireEvent.click(within(row).getByRole('checkbox', { name: 'Seleccionar a José Samudio' }))
    fireEvent.click(screen.getByRole('button', { name: 'Quitar 1 colaborador' }))

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a José Samudio del proyecto?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar del proyecto' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El equipo cambió desde que abriste la confirmación.',
    )
    expect(dialog).toBeInTheDocument()
    expect(mockedProjectDetailApi.getMembers).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    await waitFor(() => expect(mockedProjectDetailApi.getMembers).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog', { name: '¿Quitar a José Samudio del proyecto?' })).not.toBeInTheDocument()
  })
})

