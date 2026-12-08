export type MonthlyReportStatus = 'GENERATED' | 'FAILED'

export type DepartureReasonCode =
  | 'REMOVED_FROM_PROJECT'
  | 'PROJECT_DEACTIVATED'
  | 'TERMINATED'

export interface NamedEntityRef {
    id: number
    name: string
}

export interface MonthlyReportSummary{
    period: string
    status: MonthlyReportStatus
    generatedAt: string | null
    total: number | null
    hires: number | null
    departures: number | null
    firstReport: boolean
    error?: string | null
}

export interface MonthlyReportPageMeta{
    number: number
    size: number
    totalElements: number
    totalPages: number
}

export interface MonthlyReportListResponse{
    items: MonthlyReportSummary[]
    page: MonthlyReportPageMeta
}

export interface MonthlyHireItem{
    id: number
    employeeNumber: string
    name: string
    client: NamedEntityRef | null
    project: NamedEntityRef | null
}

export interface DepartureReason{
    code: DepartureReasonCode
    label: string
}

export interface MonthlyDepartureItem {
  id: number
  employeeNumber: string
  name: string
  date: string // yyyy-MM-dd
  reason: DepartureReason
  previousClient: NamedEntityRef | null
  previousProject: NamedEntityRef | null
}

export interface MonthlyReportDetail{
    period: string
    status: MonthlyReportStatus
    generatedAt: string | null
    firstReport: boolean
    total: number
    hireCount: number
    departureCount: number
    hires: MonthlyHireItem[]
    departures: MonthlyDepartureItem[]
    error?: string | null
}

export interface DownloadedReportFile{
    blob: Blob
    fileName: string
}