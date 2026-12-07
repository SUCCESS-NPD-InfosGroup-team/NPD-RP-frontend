import { dashboardApi, type DashboardApi } from './dashboard.api'

export type { DashboardApi } from './dashboard.api'

export async function getDashboardApi(): Promise<DashboardApi> {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true') {
    const mock = await import('./mocks/dashboard.mock')
    return mock.dashboardMock
  }
  return dashboardApi
}
