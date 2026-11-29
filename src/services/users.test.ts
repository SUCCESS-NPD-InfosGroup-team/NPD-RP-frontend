import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { createMockUsersApi, httpUsersApi, MOCK_ROLES, roleName, UsersApiError } from './users'
import type { User } from './users.types'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))

const mockedApiFetch = vi.mocked(apiFetch)

const user: User = {
  id: 12,
  fullName: 'Ana María Ríos',
  email: 'ana.rios@infosgroup.com',
  role: 'npd-leader',
  state: 'PENDING',
  lastAccessAt: null,
  createdAt: '2026-10-20T14:00:00Z',
  createdBy: 'María Pérez',
  version: 3,
  employee: null,
}

const employee: User['employee'] = {
  id: 17,
  employeeNumber: '1105',
  status: 'ACTIVO',
  collaborators: 6,
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('users HTTP API', () => {
  beforeEach(() => mockedApiFetch.mockReset())

  it('lists the roles through the access module', async () => {
    mockedApiFetch.mockResolvedValueOnce(json({ items: MOCK_ROLES }))
    await expect(httpUsersApi.listRoles()).resolves.toEqual(MOCK_ROLES)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/roles')
  })

  it('lists a page of users', async () => {
    const page = { items: [user], page: { number: 1, size: 25, totalElements: 26, totalPages: 2 } }
    mockedApiFetch.mockResolvedValueOnce(json(page))
    await expect(httpUsersApi.listUsers(1, 25)).resolves.toEqual(page)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users?page=1&size=25')
  })

  it('gets one user, including the edit metadata and employee link', async () => {
    const linkedUser = { ...user, employee }
    mockedApiFetch.mockResolvedValueOnce(json(linkedUser))
    await expect(httpUsersApi.getUser(12)).resolves.toEqual(linkedUser)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users/12')
  })

  it('creates a user with a JSON body', async () => {
    mockedApiFetch.mockResolvedValueOnce(json(user, 201))
    const request = { fullName: user.fullName, email: user.email, role: user.role }
    await expect(httpUsersApi.createUser(request)).resolves.toEqual(user)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
  })

  it('turns a ProblemDetails body into a UsersApiError', async () => {
    const problem = {
      status: 400,
      code: 'VALIDATION_FAILED',
      title: 'Datos inválidos',
      detail: 'No se guardó el registro. Corrige los 1 campos marcados.',
      errors: [{ field: 'email', code: 'INVALID_FORMAT', message: 'Escribe un correo válido.' }],
    }
    mockedApiFetch.mockResolvedValueOnce(json(problem, 400))
    const error = await httpUsersApi.createUser({ fullName: 'x', email: 'x', role: 'guest' }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(UsersApiError)
    expect(error).toMatchObject(problem)
  })

  it('sends an update with only the supplied fields and returns the updated user', async () => {
    const request = {
      version: 3,
      fullName: 'Ana María Ríos',
      role: 'npd-leader' as const,
      employee: {
        employeeNumber: '1105',
        genderId: 1,
        positionId: 4,
        workModeId: 2,
        hireDate: '2026-03-03',
        status: 'ACTIVO' as const,
      },
    }
    const updated = { ...user, role: 'npd-leader' as const, version: 4, employee }
    mockedApiFetch.mockResolvedValueOnce(json(updated))

    await expect(httpUsersApi.updateUser(12, request)).resolves.toEqual(updated)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users/12', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    })
  })

  it('deletes a user with its version and accepts the empty 204 response', async () => {
    mockedApiFetch.mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(httpUsersApi.deleteUser(12, 3)).resolves.toBeUndefined()
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users/12?version=3', { method: 'DELETE' })
  })

  it.each([
    ['400 VALIDATION_FAILED', 400, 'VALIDATION_FAILED', {
      errors: [{ field: 'version', code: 'REQUIRED', message: 'La versión es obligatoria.' }],
    }],
    ['404 NOT_FOUND', 404, 'NOT_FOUND', {}],
    ['409 CONCURRENT_MODIFICATION', 409, 'CONCURRENT_MODIFICATION', { currentVersion: 4 }],
    ['409 LAST_OPERATIONS_ADMINISTRATOR', 409, 'LAST_OPERATIONS_ADMINISTRATOR', {}],
    ['503 IDENTITY_PROVIDER_UNAVAILABLE', 503, 'IDENTITY_PROVIDER_UNAVAILABLE', {}],
  ] as const)('preserves delete contract details for %s', async (_label, status, code, properties) => {
    const body = { status, code, title: 'No se pudo eliminar', detail: 'No se eliminó el usuario.', ...properties }
    mockedApiFetch.mockResolvedValueOnce(json(body, status))

    await expect(httpUsersApi.deleteUser(12, 3)).rejects.toMatchObject(body)
    expect(mockedApiFetch).toHaveBeenCalledWith('access', '/users/12?version=3', { method: 'DELETE' })
  })

  it.each([
    ['400 VALIDATION_FAILED', 400, 'VALIDATION_FAILED', { errors: [{ field: 'employee.positionId', code: 'REQUIRED', message: 'Selecciona la posición.' }] }],
    ['409 CONCURRENT_MODIFICATION', 409, 'CONCURRENT_MODIFICATION', { currentVersion: 4 }],
    ['409 LAST_OPERATIONS_ADMINISTRATOR', 409, 'LAST_OPERATIONS_ADMINISTRATOR', {}],
    ['409 NPD_LEAD_WITHOUT_EMPLOYEE', 409, 'NPD_LEAD_WITHOUT_EMPLOYEE', {}],
    ['409 EXISTING_NPD_LEAD_EMPLOYEE', 409, 'EXISTING_NPD_LEAD_EMPLOYEE', {
      matchedBy: 'EMAIL',
      existingEmployee: {
        id: 24,
        name: 'Laura Ortiz',
        employeeNumber: '2045',
        email: 'laura@infosgroup.com',
        position: 'Analista',
        project: 'Proyecto A',
        leader: 'Marta Ruiz',
        status: 'ACTIVO',
        hireDate: '2021-02-01',
      },
    }],
    ['409 EMPLOYEE_NOT_LINKABLE', 409, 'EMPLOYEE_NOT_LINKABLE', {
      reason: 'HAS_USER',
      existingResourceId: 24,
      existingResourceName: 'Laura Ortiz',
    }],
    ['503 IDENTITY_PROVIDER_UNAVAILABLE', 503, 'IDENTITY_PROVIDER_UNAVAILABLE', {}],
  ] as const)('preserves typed contract details for %s', async (_label, status, code, properties) => {
    const body = { status, code, title: 'No se pudo editar', detail: 'No se guardaron los cambios.', ...properties }
    mockedApiFetch.mockResolvedValueOnce(json(body, status))

    const error = await httpUsersApi.updateUser(12, {
      version: 3,
      fullName: 'Ana María Ríos',
      role: 'guest',
    }).catch((cause: unknown) => cause)

    expect(error).toBeInstanceOf(UsersApiError)
    expect(error).toMatchObject(body)
  })

  it('uses fallback texts when the error has no body', async () => {
    mockedApiFetch.mockResolvedValueOnce(new Response(null, { status: 502 }))
    await expect(httpUsersApi.listUsers(0, 25)).rejects.toMatchObject({
      status: 502,
      code: 'API_ERROR',
      title: 'No se pudo completar la solicitud',
      detail: 'Intenta nuevamente en unos minutos.',
    })
  })
})

describe('users mock API', () => {
  it('lists roles and users sorted by full name, paginated', async () => {
    const api = createMockUsersApi()
    await expect(api.listRoles()).resolves.toHaveLength(4)
    const first = await api.listUsers(0, 2)
    expect(first.items.map(({ fullName }) => fullName)).toEqual(['Ana María Ríos', 'Beatriz Gómez'])
    expect(first.page).toEqual({ number: 0, size: 2, totalElements: 3, totalPages: 2 })
    await expect(api.listUsers(1, 2)).resolves.toMatchObject({ items: [{ fullName: 'María Pérez' }] })
  })

  it('creates a pending user with the email in lower case', async () => {
    const api = createMockUsersApi()
    const created = await api.createUser({ fullName: '  Nueva Persona ', email: 'Nueva@InfosGroup.com', role: 'guest' })
    expect(created).toMatchObject({ id: 4, fullName: 'Nueva Persona', email: 'nueva@infosgroup.com', state: 'PENDING', lastAccessAt: null })
    await expect(api.listUsers(0, 25)).resolves.toMatchObject({ page: { totalElements: 4 } })
  })

  it('updates mock users and keeps the response in GET contract shape', async () => {
    const api = createMockUsersApi([user])
    const updated = await api.updateUser(12, {
      version: 3,
      fullName: 'Ana Ríos',
      role: 'guest',
    })
    expect(updated).toMatchObject({
      id: 12,
      fullName: 'Ana Ríos',
      role: 'guest',
      createdAt: user.createdAt,
      createdBy: user.createdBy,
      version: 4,
      employee: null,
    })
    await expect(api.getUser(12)).resolves.toEqual(updated)
  })

  it('deletes mock users immediately and returns NOT_FOUND when already absent', async () => {
    const api = createMockUsersApi([user])

    await expect(api.deleteUser(12, 3)).resolves.toBeUndefined()
    await expect(api.listUsers(0, 25)).resolves.toMatchObject({ items: [], page: { totalElements: 0 } })
    await expect(api.getUser(12)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
    await expect(api.deleteUser(12, 3)).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('rejects a taken email with EMAIL_TAKEN', async () => {
    const api = createMockUsersApi([])
    await api.createUser({ fullName: 'A', email: 'a@infosgroup.com', role: 'guest' })
    await expect(api.createUser({ fullName: 'B', email: 'A@INFOSGROUP.COM', role: 'guest' }))
      .rejects.toMatchObject({ status: 409, code: 'EMAIL_TAKEN' })
  })
})

describe('roleName', () => {
  it('maps a role code to its name, or falls back to the code', () => {
    expect(roleName(MOCK_ROLES, 'npd-leader')).toBe('Líder NPD')
    expect(roleName([], 'guest')).toBe('guest')
  })
})
