import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UsersApiError, MOCK_ROLES } from '../../services/users'
import type { Catalogs, ResourceResponse } from '../../services/resources.types'
import type { Problem, User } from '../../services/users.types'
import { EditUserModal } from './EditUserModal'

const mockedUsersApi = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
}))

const mockedResourcesApi = vi.hoisted(() => ({
  getCatalogs: vi.fn(),
  getResource: vi.fn(),
}))

vi.mock('../../services/users', async () => {
  const actual = await vi.importActual<typeof import('../../services/users')>('../../services/users')
  return { ...actual, usersApi: mockedUsersApi }
})

vi.mock('../../services/resources.api', () => ({ resourcesApi: mockedResourcesApi }))

const user: User = {
  id: 17,
  fullName: 'Ana María Ríos',
  email: 'ana.rios@infosgroup.com',
  role: 'guest',
  state: 'ACTIVE',
  lastAccessAt: '2026-11-02T15:04:11Z',
  createdAt: '2026-10-20T14:00:00Z',
  createdBy: 'María Pérez',
  version: 3,
  employee: null,
}

const catalogs: Catalogs = {
  jobTitles: [],
  positions: [{ id: 4, name: 'Analista de Calidad' }],
  businessUnits: [],
  workModes: [{ id: 2, name: 'Híbrido - 2 días' }],
  genders: [{ id: 1, name: 'Femenino' }],
  talentReviews: [],
  clientRoles: [],
  equipment: [],
  terminationReasons: [],
  npdLeads: [],
  statuses: [
    { code: 'ACTIVO', label: 'Activo' },
    { code: 'LICENCIA', label: 'Licencia' },
    { code: 'BAJA', label: 'Baja' },
  ],
}

const linkedResource: ResourceResponse = {
  id: 18,
  employeeNumber: '1105',
  name: 'Ana María Ríos',
  email: 'ana.rios@infosgroup.com',
  jobTitle: null,
  position: { id: 4, name: 'Analista de Calidad' },
  level: null,
  businessUnit: null,
  workMode: { id: 2, name: 'Híbrido - 2 días' },
  gender: { id: 1, name: 'Femenino' },
  talentReview: null,
  hireDate: '2024-01-03',
  onProbation: false,
  probationEndDate: null,
  status: { code: 'ACTIVO', label: 'Activo' },
  situation: { code: 'SIN_PROYECTO', label: 'Sin proyecto' },
  assignment: null,
  vacationMonth: null,
  termination: { date: null, reason: null },
  fieldsToFix: [],
  version: 4,
  updatedAt: '2026-11-02T15:04:11Z',
  updatedBy: 'maria',
}

function problem(overrides: Partial<Problem>): UsersApiError {
  return new UsersApiError({
    status: 409,
    code: 'API_ERROR',
    title: 'No se pudo editar',
    detail: 'No se guardaron los cambios.',
    ...overrides,
  })
}

function renderModal(target = user, onUpdated = vi.fn()) {
  render(<EditUserModal user={target} roles={MOCK_ROLES} onClose={vi.fn()} onUpdated={onUpdated} />)
  return onUpdated
}

async function fillEmployeeForm(): Promise<void> {
  await screen.findByRole('option', { name: 'Femenino' })
  fireEvent.change(screen.getByLabelText('N° de empleado *'), { target: { value: '1105' } })
  fireEvent.change(screen.getByLabelText('Género *'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('Posición en Infosgroup *'), { target: { value: '4' } })
  fireEvent.change(screen.getByLabelText('Modalidad laboral *'), { target: { value: '2' } })
  fireEvent.change(screen.getByLabelText('Fecha de inicio de contrato *'), { target: { value: '03/03/2026' } })
  fireEvent.change(screen.getByLabelText('Estado *'), { target: { value: 'ACTIVO' } })
}

describe('EditUserModal', () => {
  beforeEach(() => {
    mockedUsersApi.getUser.mockReset()
    mockedUsersApi.updateUser.mockReset().mockResolvedValue({ ...user, fullName: 'Ana Ríos', version: 4 })
    mockedResourcesApi.getCatalogs.mockReset().mockResolvedValue(catalogs)
    mockedResourcesApi.getResource.mockReset().mockResolvedValue(linkedResource)
  })

  it('edits the account using the version and shows the creation attribution', async () => {
    const onUpdated = renderModal()
    expect(screen.getByText('Creado')).toBeInTheDocument()
    expect(screen.getByText(/20 oct 2026 por María Pérez/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: 'Ana Ríos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(onUpdated).toHaveBeenCalledOnce())
    expect(mockedUsersApi.updateUser).toHaveBeenCalledWith(17, {
      version: 3,
      fullName: 'Ana Ríos',
      role: 'guest',
    })
  })

  it('asks for the NPD employee fields and validates them with resource form rules', async () => {
    renderModal()
    fireEvent.change(screen.getByLabelText('Rol *'), { target: { value: 'npd-leader' } })
    expect(screen.getByText(/Un NPD Lead también se registra como empleado/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByLabelText('N° de empleado *')).toBeInTheDocument()
    expect(mockedResourcesApi.getCatalogs).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y cambiar a NPD Lead' }))
    expect(await screen.findByText('Escribe el N° de empleado.')).toBeInTheDocument()
    expect(mockedUsersApi.updateUser).not.toHaveBeenCalled()

    await fillEmployeeForm()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y cambiar a NPD Lead' }))
    await waitFor(() => expect(mockedUsersApi.updateUser).toHaveBeenCalledWith(17, {
      version: 3,
      fullName: 'Ana María Ríos',
      role: 'npd-leader',
      employee: {
        employeeNumber: '1105',
        genderId: 1,
        positionId: 4,
        workModeId: 2,
        hireDate: '2026-03-03',
        status: 'ACTIVO',
      },
    }))
  })

  it('confirms an existing employee and retries without employee data', async () => {
    const candidate = {
      id: 42,
      name: 'Laura Ortiz',
      employeeNumber: '1105',
      email: 'laura@infosgroup.com',
      position: 'Analista de Calidad',
      project: 'Proyecto A',
      leader: 'Marta Ruiz',
      status: 'ACTIVO' as const,
      hireDate: '2021-02-01',
    }
    mockedUsersApi.updateUser
      .mockRejectedValueOnce(problem({
        code: 'EXISTING_NPD_LEAD_EMPLOYEE',
        matchedBy: 'EMPLOYEE_NUMBER',
        existingEmployee: candidate,
      }))
      .mockResolvedValueOnce({
        ...user,
        role: 'npd-leader',
        version: 4,
        employee: { id: 42, employeeNumber: '1105', status: 'ACTIVO', collaborators: 0 },
      })
    renderModal()
    fireEvent.change(screen.getByLabelText('Rol *'), { target: { value: 'npd-leader' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await fillEmployeeForm()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y cambiar a NPD Lead' }))

    expect(await screen.findByRole('heading', { name: 'El N° 1105 ya está registrado' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sí, vincular empleado' }))
    await waitFor(() => expect(mockedUsersApi.updateUser).toHaveBeenCalledTimes(2))
    expect(mockedUsersApi.updateUser).toHaveBeenLastCalledWith(17, {
      version: 3,
      fullName: 'Ana María Ríos',
      role: 'npd-leader',
      linkEmployeeId: 42,
    })
  })

  it('maps employee validation errors from ProblemDetails to the right field', async () => {
    mockedUsersApi.updateUser.mockRejectedValueOnce(problem({
      status: 400,
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'employee.positionId', code: 'REQUIRED', message: 'Selecciona la posición en Infosgroup.' }],
    }))
    renderModal()
    fireEvent.change(screen.getByLabelText('Rol *'), { target: { value: 'npd-leader' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await fillEmployeeForm()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y cambiar a NPD Lead' }))

    expect(await screen.findByText('Selecciona la posición en Infosgroup.')).toBeInTheDocument()
    expect(screen.getByLabelText('Posición en Infosgroup *')).toHaveAttribute('aria-invalid', 'true')
  })

  it('reloads the user after a concurrent modification and explains the refresh', async () => {
    mockedUsersApi.updateUser.mockRejectedValueOnce(problem({ code: 'CONCURRENT_MODIFICATION', currentVersion: 4 }))
    mockedUsersApi.getUser.mockResolvedValueOnce({ ...user, fullName: 'Ana Ríos actualizada', version: 4 })
    renderModal()
    fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: 'Ana Ríos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText(/Recargamos la versión más reciente/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre completo *')).toHaveValue('Ana Ríos actualizada')
    expect(mockedUsersApi.getUser).toHaveBeenCalledWith(17)
  })

  it('shows the NPD employee repair form after NPD_LEAD_WITHOUT_EMPLOYEE', async () => {
    const orphanedLead = { ...user, role: 'npd-leader' as const }
    mockedUsersApi.updateUser.mockRejectedValueOnce(problem({ code: 'NPD_LEAD_WITHOUT_EMPLOYEE' }))
    renderModal(orphanedLead)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByText('Este usuario tiene el rol NPD Lead pero no está vinculado a un empleado. Completa sus datos para continuar.')).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha de inicio de contrato *')).toBeInTheDocument()
  })

  it('explains why an existing employee cannot be linked', async () => {
    mockedUsersApi.updateUser.mockRejectedValueOnce(problem({
      code: 'EMPLOYEE_NOT_LINKABLE',
      reason: 'HAS_USER',
      existingResourceId: 42,
      existingResourceName: 'Laura Ortiz',
    }))
    renderModal()
    fireEvent.change(screen.getByLabelText('Rol *'), { target: { value: 'npd-leader' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await fillEmployeeForm()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y cambiar a NPD Lead' }))

    expect(await screen.findByText(/Este empleado ya tiene un usuario vinculado\. Registro: Laura Ortiz\./)).toBeInTheDocument()
  })

  it('shows the backend detail when the last operations administrator cannot be demoted', async () => {
    mockedUsersApi.updateUser.mockRejectedValueOnce(problem({
      code: 'LAST_OPERATIONS_ADMINISTRATOR',
      detail: 'No puedes cambiar el rol del único Operations administrator activo.',
    }))
    renderModal({ ...user, role: 'operations-administrator' })
    fireEvent.change(screen.getByLabelText('Rol *'), { target: { value: 'guest' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No puedes cambiar el rol del único Operations administrator activo.')
  })

  it('offers retry after the identity provider is unavailable', async () => {
    mockedUsersApi.updateUser
      .mockRejectedValueOnce(problem({ status: 503, code: 'IDENTITY_PROVIDER_UNAVAILABLE' }))
      .mockResolvedValueOnce({ ...user, fullName: 'Ana Ríos', version: 4 })
    renderModal()
    fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: 'Ana Ríos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))

    await waitFor(() => expect(mockedUsersApi.updateUser).toHaveBeenCalledTimes(2))
  })

  it('loads the linked employee fields in the planner tab', async () => {
    const linkedUser = {
      ...user,
      role: 'npd-leader' as const,
      employee: { id: 18, employeeNumber: '1105', status: 'ACTIVO' as const, collaborators: 6 },
    }
    renderModal(linkedUser)
    fireEvent.click(screen.getByRole('tab', { name: 'Registro en NPD Resource Planner' }))

    expect(await screen.findByDisplayValue('Analista de Calidad')).toBeInTheDocument()
    expect(mockedResourcesApi.getResource).toHaveBeenCalledWith(18)
    expect(screen.getByText(/líder NPD de 6 colaboradores/)).toBeInTheDocument()
  })
})
