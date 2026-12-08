import { monthlyReportsApi, type MonthlyReportsApi } from './monthlyReports.api'

export type { MonthlyReportsApi } from './monthlyReports.api'
export * from './monthlyReports.types'

export async function getMonthlyReportsApi(): Promise<MonthlyReportsApi> {
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true') {
    const mock = await import('./mocks/monthlyReports.mock')
    return mock.monthlyReportsMock
  }
  return monthlyReportsApi
}