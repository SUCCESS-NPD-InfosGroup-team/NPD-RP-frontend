import { apiFetch } from './api'
import { read } from './projects.api'
import type { DashboardSummary } from './dashboard.types'

/*
 * Backend contract for SCRUM-257 and SCRUM-259, module `insights`:
 *   GET /api/v1/insights/dashboard/summary
 * The response contains indicators, clients, and composition categories.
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
    }
  },
}

export type DashboardApi = typeof dashboardApi
