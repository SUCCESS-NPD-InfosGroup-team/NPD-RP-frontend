import { apiFetch } from './api'
import { read } from './projects.api'
import type {
  DownloadedReportFile,
  MonthlyReportDetail,
  MonthlyReportListResponse,
} from './monthlyReports.types'

const REPORT_PATHS = {
  base: '/api/v1/reports/monthly',
  detail: (period: string) => `/api/v1/reports/monthly/${encodeURIComponent(period)}`,
  file: (period: string, format = 'xlsx') =>
    `/api/v1/reports/monthly/${encodeURIComponent(period)}/file?format=${encodeURIComponent(format)}`,
} as const

function extractFileName(contentDisposition: string | null, fallback: string): string {
  if (!contentDisposition) return fallback
  const utf8Match = /filename\*=UTF-8''([^;]+)/i.exec(contentDisposition)
  if (utf8Match?.[1]) return decodeURIComponent(utf8Match[1].trim())
  const plainMatch = /filename="?([^";]+)"?/i.exec(contentDisposition)
  return plainMatch?.[1]?.trim() || fallback
}

export const monthlyReportsApi = {
  async listReports(
    page = 0,
    size = 12,
    signal?: AbortSignal,
  ): Promise<MonthlyReportListResponse> {
    const query = `?page=${encodeURIComponent(String(page))}&size=${encodeURIComponent(String(size))}`
    return read<MonthlyReportListResponse>(
      await apiFetch('planner', `${REPORT_PATHS.base}${query}`, { signal }),
    )
  },

  async getReportDetail(
    period: string,
    signal?: AbortSignal,
  ): Promise<MonthlyReportDetail> {
    return read<MonthlyReportDetail>(
      await apiFetch('planner', REPORT_PATHS.detail(period), { signal }),
    )
  },

  async downloadReportFile(
    period: string,
    format: 'xlsx' = 'xlsx',
    signal?: AbortSignal,
  ): Promise<DownloadedReportFile> {
    const response = await apiFetch('planner', REPORT_PATHS.file(period, format), { signal })
    const blob = await response.blob()
    const fileName = extractFileName(
      response.headers.get('Content-Disposition'),
      `reporte-mensual-${period}.${format}`,
    )
    return { blob, fileName }
  },
}

export type MonthlyReportsApi = typeof monthlyReportsApi