import { apiFetch } from './api'
import { read } from './projects.api'
import type { DashboardSummary } from './dashboard.types'

/*
 * Backend contract for SCRUM-256, module `insights`:
 *   GET /api/v1/insights/dashboard/summary
 * The response contains indicators and every client with its resource count.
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

interface ApiDashboardSummary {
  indicators: ApiDashboardIndicators
  clients: ApiDashboardClient[]
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummary> {
    const response = await read<ApiDashboardSummary>(
      await apiFetch('insights', '/dashboard/summary'),
    )
    return {
      indicators: response.indicators,
      clients: response.clients.map((client) => ({ ...client, id: String(client.id) })),
    }
  },
}

export type DashboardApi = typeof dashboardApi
