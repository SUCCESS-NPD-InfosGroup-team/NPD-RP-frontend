import type { ArrivalEvent } from './arrivals.types'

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
  /**
   * «Distribución por género» (HE-07-HU-04, SCRUM-110): active genders of the catalog, then
   * `NO_ESPECIFICADO`. Not on Baja; they add up to `indicators.activeResources`. Totals only.
   */
  genders: CategoryResources[]
  /**
   * «Vencimientos próximos» (HE-07-HU-03, SCRUM-260): contract, assignment and probation ends of the
   * next 30 days, nearest first. Same rows as «Arribos próximos»; its size is `indicators.dueIn30Days`.
   */
  upcomingEnds: ArrivalEvent[]
}
