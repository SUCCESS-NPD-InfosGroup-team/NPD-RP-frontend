import type { RoleResources } from '../../services/dashboard.types'

export interface RoleChartEntry {
  key: string
  label: string
  resources: number
}

export function groupRolesForChart(roles: readonly RoleResources[]): RoleChartEntry[] {
  const topRoles = roles.slice(0, 5).map(({ id, name, resources }) => ({
    key: id,
    label: name,
    resources,
  }))
  const otherRoles = roles.slice(5)

  if (otherRoles.length === 0) return topRoles

  return [
    ...topRoles,
    {
      key: 'other-roles',
      label: `Otros roles (${otherRoles.length})`,
      resources: otherRoles.reduce((total, role) => total + role.resources, 0),
    },
  ]
}
