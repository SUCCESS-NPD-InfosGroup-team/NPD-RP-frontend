export interface DashboardIndicators {
  activeResources: number
  clients: number
  activeProjects: number
  internalClients: string[]
  dueIn30Days: number
  withoutClientRole: number
  withoutClientRolePercent: number
}

export interface ClientResources {
  id: string
  name: string
  internal: boolean
  resources: number
}

export interface CategoryResources {
  code: string
  label: string
  resources: number
}

export interface RoleResources {
  id: string
  name: string
  resources: number
}

export interface DashboardSummary {
  indicators: DashboardIndicators
  clients: ClientResources[]
  statuses: CategoryResources[]
  situations: CategoryResources[]
  roles: RoleResources[]
}
