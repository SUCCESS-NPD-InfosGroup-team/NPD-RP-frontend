import { apiFetch } from './api'
import { read } from './projects.api'
import type {
  MonthlyMovementsResponse,
  MonthlyReportFormat,
  MonthlyReportDetail,
  MonthlyReportListResponse,
} from './monthlyReports.types'

/** Rutas del módulo `reports`: /api/v1/reports/monthly… */
const month = (period: string) => `/monthly/${encodeURIComponent(period)}`

function pageQuery(page: number, size: number): string {
  return new URLSearchParams({ page: String(page), size: String(size) }).toString()
}

export const monthlyReportsApi = {
  /** Meses del selector, del más reciente al más antiguo. */
  async listReports(page = 0, size = 12, signal?: AbortSignal): Promise<MonthlyReportListResponse> {
    return read(await apiFetch('reports', `/monthly?${pageQuery(page, size)}`, { signal }))
  },

  /** Estado, cifras y serie de 12 meses de un mes. */
  async getReportDetail(period: string, signal?: AbortSignal): Promise<MonthlyReportDetail> {
    return read(await apiFetch('reports', month(period), { signal }))
  },

  /** Altas y bajas de un mes generado, por fecha y nombre. */
  async listMovements(
    period: string,
    page = 0,
    size = 25,
    signal?: AbortSignal,
  ): Promise<MonthlyMovementsResponse> {
    return read(await apiFetch('reports', `${month(period)}/movements?${pageQuery(page, size)}`, { signal }))
  },

  /** Deja en la auditoría quién descargó el mes, cuándo y en qué formato (HU-03 CA-03). Responde 204. */
  async recordDownload(period: string, format: MonthlyReportFormat): Promise<void> {
    const response = await apiFetch('reports', `${month(period)}/downloads`, {
      method: 'POST',
      body: JSON.stringify({ format }),
    })
    if (!response.ok) await read(response)
  },
}

export type MonthlyReportsApi = typeof monthlyReportsApi
