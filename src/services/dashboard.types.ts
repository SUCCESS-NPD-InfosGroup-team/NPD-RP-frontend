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

export interface DashboardSummary {
  indicators: DashboardIndicators
  clients: ClientResources[]
}
