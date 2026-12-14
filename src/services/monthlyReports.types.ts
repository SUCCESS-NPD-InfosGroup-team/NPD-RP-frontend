/** Estado de un mes: generado, aún no generado o fallido (se reintenta cada hora). */
export type MonthlyReportStatus = 'GENERATED' | 'NOT_GENERATED' | 'FAILED'

export type MovementType = 'HIRE' | 'DEPARTURE'

/** Formatos de descarga de un mes (HU-03 CA-01). */
export type MonthlyReportFormat = 'XLSX' | 'PDF'

export type MovementReasonCode =
  | 'NEW_IN_REPORT'
  | 'REMOVED_FROM_PROJECT'
  | 'PROJECT_DEACTIVATED'
  | 'TERMINATED'

export interface PageMeta {
  number: number
  size: number
  totalElements: number
  totalPages: number
}

export interface PageResponse<T> {
  items: T[]
  page: PageMeta
}

/** Un mes del selector. Las cifras son `null` si el mes no está generado. */
export interface MonthlyReportSummary {
  period: string // yyyy-MM
  status: MonthlyReportStatus
  generatedAt: string | null
  nextAttemptAt: string | null
  firstReport: boolean
  total: number | null
  hires: number | null
  departures: number | null
}

export type MonthlyReportListResponse = PageResponse<MonthlyReportSummary>

/** Altas y bajas de un mes del gráfico; `null` = mes sin reporte (sin barra). */
export interface MonthlySeriesPoint {
  period: string
  hires: number | null
  departures: number | null
}

export interface MonthlyReportDetail extends MonthlyReportSummary {
  netChange: number | null
  series: MonthlySeriesPoint[]
}

export interface MonthlyMovement {
  date: string // yyyy-MM-dd
  type: MovementType
  reason: { code: MovementReasonCode; label: string }
  employee: { id: number; employeeNumber: string; name: string }
  client: string | null
  project: string | null
  npdLead: string | null
}

export type MonthlyMovementsResponse = PageResponse<MonthlyMovement>
