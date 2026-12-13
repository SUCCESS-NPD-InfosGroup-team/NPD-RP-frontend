import type {
  MonthlyMovement,
  MonthlyReportDetail,
  MonthlyReportFormat,
  MonthlyReportsApi,
  MonthlySeriesPoint,
} from '../../../services/monthlyReports'
import type { ChartImage } from './monthlyReportChartImage'
import {
  COUNTING_NOTE,
  formatDate,
  formatDateTime,
  monthName,
  periodLabel,
  reportFigures,
} from './monthlyReport.format'

/** Página de movimientos que se pide al armar el archivo: el máximo que acepta la API. */
const MOVEMENTS_PAGE_SIZE = 100

export const REPORT_TITLE = 'Reporte mensual de ingresos y salidas'

export const MOVEMENT_COLUMNS = ['Fecha', 'Movimiento', 'Motivo', 'Colaborador', 'Cliente · Proyecto', 'Líder NPD']

/** Todos los movimientos del mes, no solo la página que se ve, en el mismo orden que la tabla. */
export async function loadAllMovements(api: MonthlyReportsApi, period: string): Promise<MonthlyMovement[]> {
  const first = await api.listMovements(period, 0, MOVEMENTS_PAGE_SIZE)
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.page.totalPages - 1, 0) }, (_, index) =>
      api.listMovements(period, index + 1, MOVEMENTS_PAGE_SIZE),
    ),
  )
  return [first, ...rest].flatMap((page) => page.items)
}

/** Una fila de «Movimientos del mes», con los mismos textos que la tabla de la pantalla. */
export function movementRow(item: MonthlyMovement): string[] {
  return [
    formatDate(item.date),
    item.type === 'HIRE' ? 'Alta' : 'Baja',
    item.reason.label,
    `${item.employee.name} #${item.employee.employeeNumber}`,
    [item.client, item.project].filter(Boolean).join(' · ') || 'Sin proyecto',
    item.npdLead ?? '—',
  ]
}

/** `reporte-mensual_2026-09.xlsx` / `.pdf`. */
export function reportFileName(period: string, format: MonthlyReportFormat): string {
  return `reporte-mensual_${period}.${format === 'XLSX' ? 'xlsx' : 'pdf'}`
}

function generatedLabel(report: MonthlyReportDetail): string {
  return report.generatedAt ? formatDateTime(report.generatedAt) : ''
}

function movementsTitle(report: MonthlyReportDetail, count: number): string {
  return `Movimientos de ${monthName(report.period)} (${count === 1 ? '1 registro' : `${count} registros`})`
}

/** Fila del gráfico: un mes sin reporte no tiene barras (ni 0). */
function seriesRow(point: MonthlySeriesPoint): Array<string | number | null> {
  return point.hires === null
    ? [periodLabel(point.period), null, null, 'sin reporte']
    : [periodLabel(point.period), point.hires, point.departures ?? 0]
}

/**
 * El Excel (HU-03 CA-01, CA-02): «Resumen» con las cifras del mes, «Gráfico» con la serie de 12 meses y la
 * imagen del gráfico, y «Movimientos» con todas las altas y bajas.
 */
export async function buildExcel(
  report: MonthlyReportDetail,
  movements: MonthlyMovement[],
  chart: ChartImage,
): Promise<Blob> {
  const [XLSX, { addImageToXlsx }] = await Promise.all([import('xlsx'), import('../../../utils/xlsxImage')])

  const summary = XLSX.utils.aoa_to_sheet([
    [REPORT_TITLE],
    ['Mes', periodLabel(report.period)],
    ['Generado el', generatedLabel(report)],
    [],
    ['Cifra', 'Valor', 'Detalle'],
    ...reportFigures(report).map((figure) => [figure.label, figure.value, figure.detail]),
    [],
    ['Cómo se cuenta', COUNTING_NOTE],
  ])
  summary['!cols'] = [{ wch: 24 }, { wch: 18 }, { wch: 48 }]

  const series = XLSX.utils.aoa_to_sheet([
    ['Mes', 'Altas', 'Bajas', 'Nota'],
    ...report.series.map(seriesRow),
  ])
  series['!cols'] = [{ wch: 18 }, { wch: 8 }, { wch: 8 }, { wch: 12 }]

  const table = XLSX.utils.aoa_to_sheet([
    [movementsTitle(report, movements.length)],
    MOVEMENT_COLUMNS,
    ...movements.map(movementRow),
  ])
  table['!cols'] = [{ wch: 13 }, { wch: 11 }, { wch: 34 }, { wch: 30 }, { wch: 44 }, { wch: 22 }]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, summary, 'Resumen')
  XLSX.utils.book_append_sheet(workbook, series, 'Gráfico')
  XLSX.utils.book_append_sheet(workbook, table, 'Movimientos')
  const written = new Uint8Array(XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer)
  const withChart = addImageToXlsx(written, 2, {
    png: chart.png,
    width: chart.width,
    height: chart.height,
    column: 5,
    row: 0,
    name: `Altas y bajas de los últimos 12 meses · ${monthName(report.period)} resaltado`,
  })
  return new Blob([withChart as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

/** Las fuentes estándar del PDF no tienen el signo menos tipográfico. */
export function pdfText(value: string): string {
  return value.replace(/−/g, '-')
}

/**
 * El PDF (HU-03 CA-01, CA-02), A4 vertical: las cifras, el gráfico con su serie y la tabla de movimientos,
 * con el encabezado repetido en cada página.
 */
export async function buildPdf(
  report: MonthlyReportDetail,
  movements: MonthlyMovement[],
  chart: ChartImage,
): Promise<Blob> {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 15
  const width = pageWidth - margin * 2
  let y = margin

  doc.setFont('helvetica', 'bold').setFontSize(16).setTextColor(0, 61, 122)
  doc.text(REPORT_TITLE, margin, y + 5)
  y += 12
  doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(51, 51, 51)
  doc.text(pdfText(`${periodLabel(report.period)} · Generado el ${generatedLabel(report)}`), margin, y)
  y += 8

  const figures = reportFigures(report)
  const boxWidth = width / figures.length
  figures.forEach((figure, index) => {
    const x = margin + boxWidth * index
    doc.setDrawColor(217, 217, 217).rect(x, y, boxWidth, 26)
    doc.setFont('helvetica', 'bold').setFontSize(7).setTextColor(107, 107, 107)
    doc.text(figure.label.toUpperCase(), x + 3, y + 5)
    doc.setFontSize(16).setTextColor(51, 51, 51)
    doc.text(pdfText(figure.display), x + 3, y + 13)
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(107, 107, 107)
    doc.text(doc.splitTextToSize(pdfText(figure.detail), boxWidth - 6) as string[], x + 3, y + 18)
  })
  y += 31

  doc.setFontSize(8).setTextColor(51, 51, 51)
  const note = doc.splitTextToSize(`Cómo se cuenta. ${COUNTING_NOTE}`, width) as string[]
  doc.text(note, margin, y)
  y += note.length * 3.5 + 4

  doc.setFont('helvetica', 'bold').setFontSize(10)
  doc.text(pdfText(`Altas y bajas de los últimos 12 meses · ${monthName(report.period)} resaltado`), margin, y)
  y += 3
  const chartHeight = (width * chart.height) / chart.width
  // 'FAST' comprime la imagen: sin eso jsPDF la guarda sin comprimir (varios MB)
  doc.addImage(chart.dataUrl, 'PNG', margin, y, width, chartHeight, 'chart', 'FAST')
  y += chartHeight + 4

  const cell = width / (report.series.length + 1)
  doc.setFontSize(7)
  const seriesLines: Array<[string, (point: MonthlySeriesPoint) => string]> = [
    ['Mes', (point) => point.period],
    ['Altas', (point) => (point.hires === null ? '—' : String(point.hires))],
    ['Bajas', (point) => (point.departures === null ? '—' : String(point.departures))],
  ]
  seriesLines.forEach(([label, value], line) => {
    doc.setFont('helvetica', line === 0 ? 'bold' : 'normal')
    doc.text(label, margin, y + line * 4)
    report.series.forEach((point, index) => doc.text(value(point), margin + cell * (index + 1), y + line * 4))
  })
  y += 16

  const columns = [22, 18, 38, 36, 44, 22]
  const header = () => {
    doc.setFont('helvetica', 'bold').setFontSize(8).setFillColor(242, 242, 242)
    doc.rect(margin, y - 3.5, width, 5, 'F')
    let x = margin + 1
    MOVEMENT_COLUMNS.forEach((title, index) => {
      doc.text(pdfText(title), x, y)
      x += columns[index]
    })
    y += 5
    doc.setFont('helvetica', 'normal')
  }

  doc.setFont('helvetica', 'bold').setFontSize(10)
  doc.text(pdfText(movementsTitle(report, movements.length)), margin, y)
  y += 6
  if (movements.length === 0) {
    doc.setFont('helvetica', 'normal').setFontSize(9)
    doc.text(`No hubo altas ni bajas en ${monthName(report.period)}.`, margin, y)
  } else {
    header()
  }
  movements.forEach((item) => {
    const cells = movementRow(item).map((text, index) => doc.splitTextToSize(pdfText(text), columns[index] - 2) as string[])
    const height = Math.max(...cells.map((lines) => lines.length)) * 3.5 + 1.5
    if (y + height > pageHeight - margin) {
      doc.addPage()
      y = margin + 4
      header()
    }
    let x = margin + 1
    cells.forEach((lines, index) => {
      doc.text(lines, x, y)
      x += columns[index]
    })
    doc.setDrawColor(230, 230, 230).line(margin, y + height - 3, margin + width, y + height - 3)
    y += height
  })

  const pages = doc.getNumberOfPages()
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page)
    doc.setFont('helvetica', 'normal').setFontSize(7).setTextColor(107, 107, 107)
    doc.text(`Página ${page} de ${pages}`, pageWidth - margin, pageHeight - 7, { align: 'right' })
  }
  return doc.output('blob')
}

export interface DownloadDeps {
  api: MonthlyReportsApi
  drawChart: (series: MonthlySeriesPoint[], selectedPeriod: string) => ChartImage
  save: (file: Blob, fileName: string) => Promise<void> | void
}

/**
 * Descarga un mes generado: arma el archivo con los mismos datos de la pantalla, registra la descarga en la
 * auditoría (CA-03) y solo entonces entrega el archivo. Si el registro falla, no se descarga nada.
 */
export async function downloadMonthlyReport(
  report: MonthlyReportDetail,
  format: MonthlyReportFormat,
  { api, drawChart, save }: DownloadDeps,
): Promise<void> {
  const movements = await loadAllMovements(api, report.period)
  const chart = drawChart(report.series, report.period)
  const file = format === 'XLSX' ? await buildExcel(report, movements, chart) : await buildPdf(report, movements, chart)
  await api.recordDownload(report.period, format)
  await save(file, reportFileName(report.period, format))
}
