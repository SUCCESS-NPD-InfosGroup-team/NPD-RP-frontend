// Contrato del módulo `access` del backend (HU-02 y HU-03)

export type RoleCode = 'operations-administrator' | 'npd-leader' | 'customer-success' | 'guest'
export type UserState = 'PENDING' | 'ACTIVE' | 'DISABLED'

export interface Role {
  code: RoleCode
  name: string
  description: string
}

export interface RolesResponse {
  items: Role[]
}

export interface CreateUserRequest {
  fullName: string
  email: string
  role: RoleCode
}

export interface UserEmployee {
  id: number
  employeeNumber: string
  status: 'ACTIVO' | 'LICENCIA' | 'BAJA'
  collaborators: number
}

export interface User {
  id: number
  fullName: string
  email: string
  role: RoleCode
  state: UserState
  /** ISO-8601 UTC; null hasta su primer acceso */
  lastAccessAt: string | null
  /** ISO-8601 UTC */
  createdAt: string
  createdBy: string
  version: number
  employee: UserEmployee | null
}

export interface NpdLeadEmployeeRequest {
  employeeNumber: string
  genderId: number
  positionId: number
  workModeId: number
  hireDate: string
  status: 'ACTIVO' | 'LICENCIA'
}

export interface UpdateUserRequest {
  version: number
  fullName: string
  role: RoleCode
  employee?: NpdLeadEmployeeRequest
  linkEmployeeId?: number | null
}

export interface ExistingNpdLeadEmployee {
  id: number
  name: string
  employeeNumber: string
  email: string | null
  position: string | null
  project: string | null
  leader: string | null
  status: 'ACTIVO' | 'LICENCIA' | 'BAJA'
  hireDate: string
}

export interface PageInfo {
  number: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Page<T> {
  items: T[]
  page: PageInfo
}

export type CreateUserField = keyof CreateUserRequest

export interface FieldError {
  field: string
  code: string
  message: string
}

/** Cuerpo ProblemDetails (RFC 9457) de los errores del backend */
export interface Problem {
  status: number
  code: string
  title: string
  detail: string
  errors?: FieldError[]
  currentVersion?: number
  matchedBy?: 'EMAIL' | 'EMPLOYEE_NUMBER'
  existingEmployee?: ExistingNpdLeadEmployee
  reason?: 'HAS_USER' | 'NOT_NPD_LEAD' | 'TERMINATED'
  existingResourceId?: number
  existingResourceName?: string
}

export interface UsersApi {
  listRoles(): Promise<Role[]>
  /** `page` empieza en 0 */
  listUsers(page: number, size: number): Promise<Page<User>>
  getUser(id: number): Promise<User>
  createUser(request: CreateUserRequest): Promise<User>
  updateUser(id: number, request: UpdateUserRequest): Promise<User>
  deleteUser(id: number, version: number): Promise<void>
}
