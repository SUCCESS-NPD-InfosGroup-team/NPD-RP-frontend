export const PERMISSION_ROLES = [
  'operations-administrator',
  'customer-success',
  'guest',
] as const

export type PermissionRole = (typeof PERMISSION_ROLES)[number]
export type AccessLevel = 'completo' | 'solo-lectura' | 'sin-acceso'
export type PermissionAction =
  | 'projects-view-export'
  | 'projects-create-edit'
  | 'projects-assign-collaborators'
  | 'users-manage'

type PermissionByRole = Record<PermissionRole, AccessLevel>
type ActionByRole = Record<PermissionRole, boolean>

export interface PermissionScreenDefinition {
  id: string
  title: string
  subtitle: string
  access: PermissionByRole
  actions?: readonly {
    id: PermissionAction
    title: string
    allowed: ActionByRole
  }[]
}

const allRoles: PermissionByRole = {
  'operations-administrator': 'completo',
  'customer-success': 'completo',
  guest: 'completo',
}

const readOnlyPlannerRoles: PermissionByRole = {
  'operations-administrator': 'completo',
  'customer-success': 'solo-lectura',
  guest: 'solo-lectura',
}

const operationsOnly: PermissionByRole = {
  'operations-administrator': 'completo',
  'customer-success': 'sin-acceso',
  guest: 'sin-acceso',
}

const yesForOperationsOnly: ActionByRole = {
  'operations-administrator': true,
  'customer-success': false,
  guest: false,
}

const yesForAllRoles: ActionByRole = {
  'operations-administrator': true,
  'customer-success': true,
  guest: true,
}

export const PERMISSION_MATRIX = [
  {
    id: 'login',
    title: 'Iniciar sesión',
    subtitle: 'Correo y contraseña o cuenta de Google',
    access: allRoles,
  },
  {
    id: 'resources',
    title: 'Recursos (Roster y Tabla)',
    subtitle: 'Toda la información del planner (Excel)',
    access: readOnlyPlannerRoles,
  },
  {
    id: 'resource-detail',
    title: 'Detalle del recurso',
    subtitle: 'Panel lateral con todos los campos del planner',
    access: readOnlyPlannerRoles,
  },
  {
    id: 'arrivals',
    title: 'Arribos próximos',
    subtitle: 'Fines de asignación, contrato y probatoria',
    access: readOnlyPlannerRoles,
  },
  {
    id: 'projects',
    title: 'Proyectos (lista y detalle)',
    subtitle: 'Clientes, proyectos y su equipo',
    access: readOnlyPlannerRoles,
    actions: [
      {
        id: 'projects-view-export',
        title: 'Ver y exportar',
        allowed: yesForAllRoles,
      },
      {
        id: 'projects-create-edit',
        title: 'Crear y editar proyectos',
        allowed: yesForOperationsOnly,
      },
      {
        id: 'projects-assign-collaborators',
        title: 'Asignar, mover y quitar colaboradores',
        allowed: yesForOperationsOnly,
      },
    ],
  },
  {
    id: 'resource-editor',
    title: 'Registrar / editar recurso',
    subtitle: 'Formulario de alta y edición',
    access: operationsOnly,
  },
  {
    id: 'dashboard',
    title: 'Tablero y reporte mensual',
    subtitle: 'Gráficas, vencimientos y altas y bajas del mes',
    access: operationsOnly,
  },
  {
    id: 'audit',
    title: 'Auditoría del registro',
    subtitle: 'Quién cambió qué y cuándo',
    access: operationsOnly,
  },
  {
    id: 'users',
    title: 'Usuarios y roles',
    subtitle: 'Cuentas, roles y esta matriz',
    access: operationsOnly,
    actions: [
      {
        id: 'users-manage',
        title: 'Crear, editar y desactivar usuarios',
        allowed: yesForOperationsOnly,
      },
    ],
  },
  {
    id: 'notifications',
    title: 'Avisos por correo',
    subtitle: 'Fechas de envío y lista de exclusión de cada aviso',
    access: operationsOnly,
  },
  {
    id: 'collaborator-history',
    title: 'Historial del colaborador',
    subtitle: 'Línea de tiempo: evaluaciones, reconocimientos, incidentes y cambios de rol',
    access: {
      'operations-administrator': 'completo',
      'customer-success': 'solo-lectura',
      guest: 'sin-acceso',
    },
  },
] as const satisfies readonly PermissionScreenDefinition[]

function isPermissionRole(value: unknown): value is PermissionRole {
  return typeof value === 'string'
    && (PERMISSION_ROLES as readonly string[]).includes(value)
}

function rolesFrom(value: unknown): PermissionRole[] {
  const candidates: unknown[] = Array.isArray(value) ? value : [value]
  return candidates.filter(isPermissionRole)
}

function getScreen(screen: string): PermissionScreenDefinition | undefined {
  return PERMISSION_MATRIX.find((entry) => entry.id === screen)
}

export function getAccessLevel(role: unknown, screen: string): AccessLevel | undefined {
  const entry = getScreen(screen)
  if (!entry) return undefined

  const roleKeys = rolesFrom(role)
  let effectiveLevel: AccessLevel = 'sin-acceso'
  for (const roleKey of roleKeys) {
    const level = entry.access[roleKey]
    if (level === 'completo') return level
    if (level === 'solo-lectura') effectiveLevel = level
  }
  return roleKeys.length > 0 ? effectiveLevel : undefined
}

export function canView(role: unknown, screen: string): boolean {
  const level = getAccessLevel(role, screen)
  return level !== undefined && level !== 'sin-acceso'
}

export function canEdit(role: unknown, screen: string): boolean {
  return getAccessLevel(role, screen) === 'completo'
}

export function canDo(role: unknown, action: string): boolean {
  const roleKeys = rolesFrom(role)
  if (roleKeys.length === 0) return false

  return PERMISSION_MATRIX.some((screen) =>
    'actions' in screen && screen.actions.some((definition) =>
      definition.id === action
      && roleKeys.some((roleKey) => definition.allowed[roleKey]),
    ),
  )
}
