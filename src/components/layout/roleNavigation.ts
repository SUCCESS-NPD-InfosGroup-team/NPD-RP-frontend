import { canDo, canEdit, canView } from '../../config/permissionMatrix'

export type NavigationItemId =
  | 'resources'
  | 'projects'
  | 'arrivals'
  | 'dashboard'
  | 'users'
  | 'notifications'
  | 'audit'

export interface NavigationItem {
  id: NavigationItemId
  label: string
  path: string
  screen: string
  showInNavigation?: boolean
}

export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    id: 'resources',
    label: 'Recursos',
    path: '/recursos',
    screen: 'resources',
  },
  {
    id: 'projects',
    label: 'Proyectos',
    path: '/proyectos',
    screen: 'projects',
  },
  {
    id: 'arrivals',
    label: 'Arribos próximos',
    path: '/arribos-proximos',
    screen: 'arrivals',
    showInNavigation: false,
  },
  {
    id: 'dashboard',
    label: 'Tablero',
    path: '/tablero',
    screen: 'dashboard',
  },
  {
    id: 'users',
    label: 'Usuarios',
    path: '/usuarios',
    screen: 'users',
  },
  {
    id: 'notifications',
    label: 'Avisos',
    path: '/avisos',
    screen: 'notifications',
  },
  {
    id: 'audit',
    label: 'Auditoría',
    path: '/auditoria',
    screen: 'audit',
    showInNavigation: false,
  },
]

export function getNavigationForRole(role: unknown): NavigationItem[] {
  return NAVIGATION_ITEMS.filter(
    ({ screen, showInNavigation = true }) =>
      showInNavigation && canView(role, screen),
  )
}

export function canAccessNavigationItem(
  role: unknown,
  itemId: string,
): boolean {
  const item = NAVIGATION_ITEMS.find(({ id }) => id === itemId)
  return item ? canView(role, item.screen) : false
}

export function canRegisterResources(role: unknown): boolean {
  return canEdit(role, 'resource-editor')
}

export function canCreateProjects(role: unknown): boolean {
  return canDo(role, 'projects-create-edit')
}
