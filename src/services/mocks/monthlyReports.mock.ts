import type { MonthlyReportsApi } from '../monthlyReports.api'
import type {
  MonthlyMovement,
  MonthlyReportDetail,
  MonthlyReportSummary,
  MonthlySeriesPoint,
} from '../monthlyReports.types'

/** Datos de ejemplo de la pestaña «Reporte mensual» (VITE_USE_MOCK_API=true). */
const SUMMARIES: MonthlyReportSummary[] = [
  {
    period: '2026-10', status: 'NOT_GENERATED', generatedAt: null,
    nextAttemptAt: '2026-11-01T06:00:00-05:00', firstReport: false, total: null, hires: null, departures: null,
  },
  {
    period: '2026-09', status: 'GENERATED', generatedAt: '2026-10-01T06:00:00-05:00',
    nextAttemptAt: null, firstReport: false, total: 161, hires: 3, departures: 3,
  },
  {
    period: '2026-08', status: 'FAILED', generatedAt: null,
    nextAttemptAt: '2026-10-07T10:00:00-05:00', firstReport: false, total: null, hires: null, departures: null,
  },
  {
    period: '2026-07', status: 'GENERATED', generatedAt: '2026-08-01T06:00:00-05:00',
    nextAttemptAt: null, firstReport: true, total: 158, hires: 0, departures: 0,
  },
]

const SERIES_VALUES: Array<[string, number | null, number | null]> = [
  ['2025-11', 2, 1], ['2025-12', 1, 2], ['2026-01', 4, 1], ['2026-02', 3, 0], ['2026-03', 2, 2],
  ['2026-04', 5, 1], ['2026-05', 3, 3], ['2026-06', 2, 1], ['2026-07', 4, 2], ['2026-08', 6, 1],
  ['2026-09', 3, 3], ['2026-10', null, null],
]

const SERIES: MonthlySeriesPoint[] = SERIES_VALUES.map(([period, hires, departures]) => ({ period, hires, departures }))

const SEPTEMBER: MonthlyMovement[] = [
  movement('2026-09-07', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1066, 'Paola Vergara', 'COPA', 'Copa Airlines - Test PSS (Wilson)', 'Omar Delgado'),
  movement('2026-09-11', 'DEPARTURE', 'REMOVED_FROM_PROJECT', 'Quitado del proyecto', 902, 'Martín Solano', 'TIGO', 'Tigo', 'Abdiel Pinzón'),
  movement('2026-09-14', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1061, 'Carmen Ábrego', 'BANESCO', 'Banesco - Oracle Fusion', 'Lorena Batista'),
  movement('2026-09-21', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1071, 'Kevin Rodríguez', 'CAJA DE AHORROS', 'Caja de Ahorros', 'Ricardo Him'),
  movement('2026-09-25', 'DEPARTURE', 'REMOVED_FROM_PROJECT', 'Quitado del proyecto', 1012, 'Diana Vega', 'TVN', 'TVN - Pruebas de regresión', 'Itzel Quintero'),
  movement('2026-09-30', 'DEPARTURE', 'TERMINATED', 'Estado Baja · Renuncia voluntaria', 688, 'Raúl Batista', 'BANCO MERCANTIL', 'Banco Mercantil', 'Abdiel Pinzón'),
]

function movement(
  date: string, type: MonthlyMovement['type'], code: MonthlyMovement['reason']['code'], label: string,
  id: number, name: string, client: string, project: string, npdLead: string,
): MonthlyMovement {
  return { date, type, reason: { code, label }, employee: { id, employeeNumber: String(id), name }, client, project, npdLead }
}

function detail(period: string): MonthlyReportDetail {
  const summary = SUMMARIES.find((item) => item.period === period)
  if (!summary) throw new Error('No existe el reporte de ese mes.')
  const netChange = summary.hires === null || summary.departures === null ? null : summary.hires - summary.departures
  return { ...summary, netChange, series: SERIES }
}

export const monthlyReportsMock: MonthlyReportsApi = {
  async listReports(page = 0, size = 12) {
    const items = SUMMARIES.slice(page * size, (page + 1) * size)
    return { items, page: { number: page, size, totalElements: SUMMARIES.length, totalPages: Math.ceil(SUMMARIES.length / size) } }
  },
  async getReportDetail(period: string) {
    return detail(period)
  },
  async listMovements(period: string, page = 0, size = 25) {
    const all = period === '2026-09' ? SEPTEMBER : []
    const items = all.slice(page * size, (page + 1) * size)
    return { items, page: { number: page, size, totalElements: all.length, totalPages: Math.ceil(all.length / size) } }
  },
  async recordDownload(period: string) {
    if (detail(period).status !== 'GENERATED') throw new Error('El mes no está generado.')
  },
}
