import type { MonthlyReportsApi } from '../monthlyReports.api'
import type {
  DownloadedReportFile,
  MonthlyReportDetail,
  MonthlyReportListResponse,
  MonthlyReportSummary,
} from '../monthlyReports.types'

const MOCK_DETAILS: Record<string, MonthlyReportDetail> = {
  '2026-11': {
    period: '2026-11',
    status: 'GENERATED',
    generatedAt: '2026-12-01T05:00:12Z',
    firstReport: false,
    total: 51,
    hireCount: 3,
    departureCount: 2,
    hires: [
      {
        id: 890,
        employeeNumber: '1324',
        name: 'Laura Arango Morales',
        client: { id: 3, name: 'Banco Andino' },
        project: { id: 3, name: 'Banca Móvil' },
      },
      {
        id: 891,
        employeeNumber: '1325',
        name: 'Carlos Mendoza Ruiz',
        client: { id: 4, name: 'Seguros del Istmo' },
        project: { id: 7, name: 'Portal Clientes' },
      },
      {
        id: 892,
        employeeNumber: '1326',
        name: 'Sofía Castillo Vega',
        client: null,
        project: null,
      },
    ],
    departures: [
      {
        id: 912,
        employeeNumber: '1138',
        name: 'Daniela Lozano Peña',
        date: '2026-11-18',
        reason: { code: 'REMOVED_FROM_PROJECT', label: 'Quitado del proyecto' },
        previousClient: { id: 6, name: 'Telco Sur' },
        previousProject: { id: 11, name: 'Facturación' },
      },
      {
        id: 913,
        employeeNumber: '1095',
        name: 'Jorge Herrera Díaz',
        date: '2026-11-25',
        reason: { code: 'TERMINATED', label: 'Baja' },
        previousClient: { id: 3, name: 'Banco Andino' },
        previousProject: { id: 5, name: 'Core Pagos' },
      },
    ],
  },
  '2026-09': {
    period: '2026-09',
    status: 'GENERATED',
    generatedAt: '2026-10-01T05:00:08Z',
    firstReport: false,
    total: 49,
    hireCount: 0,
    departureCount: 0,
    hires: [],
    departures: [],
  },
  '2026-08': {
    period: '2026-08',
    status: 'GENERATED',
    generatedAt: '2026-09-01T05:00:05Z',
    firstReport: true,
    total: 49,
    hireCount: 0,
    departureCount: 1,
    hires: [],
    departures: [
      {
        id: 801,
        employeeNumber: '1044',
        name: 'Andrés Salgado Mora',
        date: '2026-08-22',
        reason: { code: 'PROJECT_DEACTIVATED', label: 'Proyecto desactivado' },
        previousClient: { id: 2, name: 'Retail Norte' },
        previousProject: { id: 9, name: 'Inventario Web' },
      },
    ],
  },
}

const MOCK_SUMMARIES: MonthlyReportSummary[] = [
  {
    period: '2026-11',
    status: 'GENERATED',
    generatedAt: '2026-12-01T05:00:12Z',
    total: 51,
    hires: 3,
    departures: 2,
    firstReport: false,
  },
  {
    period: '2026-10',
    status: 'FAILED',
    generatedAt: '2026-11-01T05:00:19Z',
    total: null,
    hires: null,
    departures: null,
    firstReport: false,
    error: 'No se pudo completar la generación automática del reporte de octubre.',
  },
  {
    period: '2026-09',
    status: 'GENERATED',
    generatedAt: '2026-10-01T05:00:08Z',
    total: 49,
    hires: 0,
    departures: 0,
    firstReport: false,
  },
  {
    period: '2026-08',
    status: 'GENERATED',
    generatedAt: '2026-09-01T05:00:05Z',
    total: 49,
    hires: 0,
    departures: 1,
    firstReport: true,
  },
]

export const monthlyReportsMock: MonthlyReportsApi = {
  async listReports(page = 0, size = 12): Promise<MonthlyReportListResponse> {
    const start = page * size
    const items = MOCK_SUMMARIES.slice(start, start + size)
    return {
      items,
      page: {
        number: page,
        size,
        totalElements: MOCK_SUMMARIES.length,
        totalPages: Math.max(1, Math.ceil(MOCK_SUMMARIES.length / size)),
      },
    }
  },

  async getReportDetail(period: string): Promise<MonthlyReportDetail> {
    const detail = MOCK_DETAILS[period]
    if (!detail) {
      throw new Error(`No existe detalle disponible para el periodo ${period}.`)
    }
    return detail
  },

  async downloadReportFile(period: string): Promise<DownloadedReportFile> {
    const detail = MOCK_DETAILS[period]
    if (!detail) {
      throw new Error(`No hay archivo disponible para el periodo ${period}.`)
    }
    const XLSX = await import('xlsx')
    const workbook = XLSX.utils.book_new()
    const hiresSheet = XLSX.utils.json_to_sheet(
      detail.hires.map((h) => ({
        'Número empleado': h.employeeNumber,
        Nombre: h.name,
        Cliente: h.client?.name ?? 'Sin cliente',
        Proyecto: h.project?.name ?? 'Sin proyecto',
      })),
    )
    const departuresSheet = XLSX.utils.json_to_sheet(
      detail.departures.map((d) => ({
        'Número empleado': d.employeeNumber,
        Nombre: d.name,
        Fecha: d.date,
        Motivo: d.reason.label,
        'Cliente anterior': d.previousClient?.name ?? 'Sin cliente',
        'Proyecto anterior': d.previousProject?.name ?? 'Sin proyecto',
      })),
    )
    XLSX.utils.book_append_sheet(workbook, hiresSheet, 'Ingresos')
    XLSX.utils.book_append_sheet(workbook, departuresSheet, 'Salidas')
    const buffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
    return {
      blob: new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      fileName: `reporte-mensual-${period}.xlsx`,
    }
  },
}