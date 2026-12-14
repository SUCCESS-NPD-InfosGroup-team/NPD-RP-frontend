import { apiFetch } from './api'
import { mapArrival, type ApiArrival } from './arrivals.api'
import { read } from './projects.api'
import type { DashboardSummary } from './dashboard.types'

/*
 * Backend contract for SCRUM-257 and SCRUM-259, module `insights`:
 *   GET /api/v1/insights/dashboard/summary
 * The response contains indicators, clients, composition categories and, since SCRUM-260, the
 * ends of the next 30 days (`upcomingEnds`, the same row as «Arribos próximos») and, since SCRUM-110,
 * the totals per gender (`genders`).
 * This adapter is the only frontend file that knows the API response shape.
 */
interface ApiDashboardIndicators {
  activeResources: number
  clients: number
  activeProjects: number
  internalClients: string[]
  dueIn30Days: number
  withoutClientRole: number
  withoutClientRolePercent: number
}

interface ApiDashboardClient {
  id: number
  name: string
  internal: boolean
  resources: number
}

interface ApiCategoryResources {
  code: string
  label: string
  resources: number
}

interface ApiRoleResources {
  id: number
  name: string
  resources: number
}

interface ApiDashboardSummary {
  indicators: ApiDashboardIndicators
  clients: ApiDashboardClient[]
  statuses?: ApiCategoryResources[]
  situations?: ApiCategoryResources[]
  roles?: ApiRoleResources[]
  /** Optional only so an older backend without SCRUM-110 still loads the Tablero */
  genders?: ApiCategoryResources[]
  /** Optional only so an older backend without SCRUM-260 still loads the Tablero */
  upcomingEnds?: ApiArrival[]
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const response = await read<ApiDashboardSummary>(
      await apiFetch('insights', '/dashboard/summary'),
    )
    return {
      indicators: response.indicators,
      clients: response.clients.map((client) => ({ ...client, id: String(client.id) })),
      statuses: response.statuses ?? [],
      situations: response.situations ?? [],
      roles: (response.roles ?? []).map((role) => ({ ...role, id: String(role.id) })),
      genders: response.genders ?? [],
      upcomingEnds: (response.upcomingEnds ?? []).map(mapArrival),
    }
  },
}

export type DashboardApi = typeof dashboardApi
