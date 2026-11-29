import { apiFetch } from './api'
import type {
  CreateUserRequest,
  Page,
  Problem,
  Role,
  RoleCode,
  RolesResponse,
  UpdateUserRequest,
  User,
  UsersApi,
} from './users.types'

/** Error del backend con su ProblemDetails. Se decide por `code`, nunca por los textos. */
export class UsersApiError extends Error implements Problem {
  readonly status: number
  readonly code: string
  readonly title: string
  readonly detail: string
  readonly errors?: NonNullable<Problem['errors']>
  readonly currentVersion?: Problem['currentVersion']
  readonly matchedBy?: Problem['matchedBy']
  readonly existingEmployee?: Problem['existingEmployee']
  readonly reason?: Problem['reason']
  readonly existingResourceId?: Problem['existingResourceId']
  readonly existingResourceName?: Problem['existingResourceName']

  constructor(problem: Problem) {
    super(problem.detail)
    this.name = 'UsersApiError'
    this.status = problem.status
    this.code = problem.code
    this.title = problem.title
    this.detail = problem.detail
    this.errors = problem.errors
    this.currentVersion = problem.currentVersion
    this.matchedBy = problem.matchedBy
    this.existingEmployee = problem.existingEmployee
    this.reason = problem.reason
    this.existingResourceId = problem.existingResourceId
    this.existingResourceName = problem.existingResourceName
  }
}

const FALLBACK_TITLE = 'No se pudo completar la solicitud'
const FALLBACK_DETAIL = 'Intenta nuevamente en unos minutos.'

async function responseError(response: Response): Promise<UsersApiError> {
  const body = await response.json().catch(() => ({})) as Partial<Problem>
  return new UsersApiError({
    status: response.status,
    code: body.code ?? 'API_ERROR',
    title: body.title ?? FALLBACK_TITLE,
    detail: body.detail ?? FALLBACK_DETAIL,
    errors: body.errors,
    currentVersion: body.currentVersion,
    matchedBy: body.matchedBy,
    existingEmployee: body.existingEmployee,
    reason: body.reason,
    existingResourceId: body.existingResourceId,
    existingResourceName: body.existingResourceName,
  })
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) throw await responseError(response)
  return await response.json() as T
}

function userPath(id: number): string {
  return `/users/${encodeURIComponent(String(id))}`
}

export const httpUsersApi: UsersApi = {
  async listRoles() {
    const body = await read<RolesResponse>(await apiFetch('access', '/roles'))
    return body.items
  },
  async listUsers(page, size) {
    const params = new URLSearchParams({ page: String(page), size: String(size) })
    return read<Page<User>>(await apiFetch('access', `/users?${params.toString()}`))
  },
  async getUser(id) {
    return read<User>(await apiFetch('access', userPath(id)))
  },
  async createUser(request) {
    return read<User>(await apiFetch('access', '/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }))
  },
  async updateUser(id, request: UpdateUserRequest) {
    return read<User>(await apiFetch('access', userPath(id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }))
  },
  async deleteUser(id, version) {
    const params = new URLSearchParams({ version: String(version) })
    const response = await apiFetch('access', `${userPath(id)}?${params.toString()}`, { method: 'DELETE' })
    if (!response.ok) throw await responseError(response)
  },
}

// --- Datos simulados para trabajar sin backend (VITE_USE_MOCK_API=true) ---

export const MOCK_ROLES: readonly Role[] = [
  { code: 'operations-administrator', name: 'Administrador de operaciones', description: 'Gestiona recursos, proyectos y usuarios de la plataforma.' },
  { code: 'npd-leader', name: 'Líder NPD', description: 'Consulta los recursos y proyectos.' },
  { code: 'customer-success', name: 'Customer Success', description: 'Consulta los recursos y proyectos.' },
  { code: 'guest', name: 'Invitado', description: 'Solo consulta la información de la plataforma.' },
]

export const MOCK_USERS: readonly User[] = [
  { id: 1, fullName: 'Ana María Ríos', email: 'ana.rios@infosgroup.com', role: 'npd-leader', state: 'PENDING', lastAccessAt: null, createdAt: '2026-10-20T14:00:00Z', createdBy: 'María Pérez', version: 0, employee: null },
  { id: 2, fullName: 'Beatriz Gómez', email: 'beatriz.gomez@infosgroup.com', role: 'guest', state: 'ACTIVE', lastAccessAt: '2026-11-02T15:04:11Z', createdAt: '2026-10-21T14:00:00Z', createdBy: 'María Pérez', version: 0, employee: null },
  { id: 3, fullName: 'María Pérez', email: 'maria.perez@infosgroup.com', role: 'operations-administrator', state: 'ACTIVE', lastAccessAt: '2026-11-01T13:30:00Z', createdAt: '2026-10-22T14:00:00Z', createdBy: 'Sistema', version: 0, employee: null },
]

export function createMockUsersApi(initialUsers: readonly User[] = MOCK_USERS): UsersApi {
  let users = initialUsers.map((user) => ({ ...user }))
  return {
    listRoles: () => Promise.resolve(MOCK_ROLES.map((role) => ({ ...role }))),
    listUsers(page, size) {
      const sorted = [...users].sort((a, b) => a.fullName.localeCompare(b.fullName, 'es'))
      return Promise.resolve({
        items: sorted.slice(page * size, (page + 1) * size),
        page: { number: page, size, totalElements: sorted.length, totalPages: Math.ceil(sorted.length / size) },
      })
    },
    getUser(id) {
      const user = users.find((item) => item.id === id)
      return user
        ? Promise.resolve({ ...user, employee: user.employee ? { ...user.employee } : null })
        : Promise.reject(new UsersApiError({ status: 404, code: 'NOT_FOUND', title: 'Usuario no encontrado', detail: 'No existe el usuario.' }))
    },
    createUser(request: CreateUserRequest) {
      const email = request.email.trim().toLowerCase()
      if (users.some((user) => user.email === email)) {
        return Promise.reject(new UsersApiError({
          status: 409,
          code: 'EMAIL_TAKEN',
          title: 'Correo ya registrado',
          detail: `Ya existe un usuario con el correo ${email}.`,
        }))
      }
      const user: User = {
        id: Math.max(0, ...users.map(({ id }) => id)) + 1,
        fullName: request.fullName.trim(),
        email,
        role: request.role,
        state: 'PENDING',
        lastAccessAt: null,
        createdAt: new Date().toISOString(),
        createdBy: 'Administrador',
        version: 0,
        employee: null,
      }
      users = [...users, user]
      return Promise.resolve({ ...user })
    },
    updateUser(id, request) {
      const current = users.find((item) => item.id === id)
      if (!current) {
        return Promise.reject(new UsersApiError({ status: 404, code: 'NOT_FOUND', title: 'Usuario no encontrado', detail: 'No existe el usuario.' }))
      }
      if (request.version !== current.version) {
        return Promise.reject(new UsersApiError({
          status: 409,
          code: 'CONCURRENT_MODIFICATION',
          title: 'El usuario cambió',
          detail: 'Otra persona modificó este usuario.',
          currentVersion: current.version,
        }))
      }
      const employee = request.employee
        ? {
            id: Math.max(0, ...users.flatMap((item) => item.employee ? [item.employee.id] : [])) + 1,
            employeeNumber: request.employee.employeeNumber,
            status: request.employee.status,
            collaborators: 0,
          }
        : current.employee
      const updated: User = {
        ...current,
        fullName: request.fullName.trim(),
        role: request.role,
        version: current.fullName === request.fullName.trim() && current.role === request.role
          ? current.version
          : current.version + 1,
        employee: employee ? { ...employee } : null,
      }
      users = users.map((item) => item.id === id ? updated : item)
      return Promise.resolve({ ...updated, employee: updated.employee ? { ...updated.employee } : null })
    },
    deleteUser(id) {
      if (!users.some((item) => item.id === id)) {
        return Promise.reject(new UsersApiError({ status: 404, code: 'NOT_FOUND', title: 'Usuario no encontrado', detail: 'No existe el usuario.' }))
      }
      users = users.filter((item) => item.id !== id)
      return Promise.resolve()
    },
  }
}

export const usersApi: UsersApi =
  import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true' ? createMockUsersApi() : httpUsersApi

export function roleName(roles: readonly Role[], code: RoleCode): string {
  return roles.find((role) => role.code === code)?.name ?? code
}
