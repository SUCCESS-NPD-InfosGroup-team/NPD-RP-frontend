import { strFromU8, unzipSync } from 'fflate'
import * as XLSX from 'xlsx'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { monthlyReportsMock } from '../../../services/mocks/monthlyReports.mock'
import type { MonthlyMovement, MonthlyReportDetail, MonthlyReportsApi } from '../../../services/monthlyReports'
import type { ChartImage } from './monthlyReportChartImage'
import {
  buildExcel,
  buildPdf,
  downloadMonthlyReport,
  loadAllMovements,
  movementRow,
  pdfText,
  reportFileName,
} from './monthlyReportExport'

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

const chart: ChartImage = {
  png: Uint8Array.from(atob(PNG_BASE64), (char) => char.charCodeAt(0)),
  dataUrl: `data:image/png;base64,${PNG_BASE64}`,
  width: 900,
  height: 300,
}

let september: MonthlyReportDetail
let movements: MonthlyMovement[]

async function bytes(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer())
}

/** El PDF sin comprimir, como texto: los textos ASCII se leen tal cual. */
async function pdfSource(blob: Blob): Promise<string> {
  return Array.from(await bytes(blob), (byte) => String.fromCharCode(byte)).join('')
}

function movement(index: number): MonthlyMovement {
  return {
    date: '2026-09-07',
    type: index % 2 ? 'DEPARTURE' : 'HIRE',
    reason: { code: 'NEW_IN_REPORT', label: 'Nuevo en el reporte' },
    employee: { id: index, employeeNumber: String(1000 + index), name: `Persona ${index}` },
    client: 'COPA',
    project: null,
    npdLead: null,
  }
}

beforeEach(async () => {
  september = await monthlyReportsMock.getReportDetail('2026-09')
  movements = (await monthlyReportsMock.listMovements('2026-09', 0, 100)).items
})

describe('monthly report files', () => {
  it('loads every page of movements, not only the one on screen', async () => {
    const all = Array.from({ length: 230 }, (_, index) => movement(index))
    const listMovements = vi.fn(async (_period: string, page = 0, size = 25) => ({
      items: all.slice(page * size, (page + 1) * size),
      page: { number: page, size, totalElements: all.length, totalPages: Math.ceil(all.length / size) },
    }))

    const loaded = await loadAllMovements({ ...monthlyReportsMock, listMovements }, '2026-09')

    expect(loaded).toEqual(all)
    expect(listMovements.mock.calls.map(([, page, size]) => [page, size])).toEqual([[0, 100], [1, 100], [2, 100]])
  })

  it('writes the movements with the texts of the table', () => {
    expect(movementRow(movements[1])).toEqual([
      '11 sep 2026', 'Baja', 'Quitado del proyecto', 'Martín Solano #902', 'TIGO · Tigo', 'Abdiel Pinzón',
    ])
    expect(movementRow(movement(0))).toEqual(['07 sep 2026', 'Alta', 'Nuevo en el reporte', 'Persona 0 #1000', 'COPA', '—'])
    expect(movementRow({ ...movement(0), client: null })).toContain('Sin proyecto')
  })

  it('names the files by month and format', () => {
    expect(reportFileName('2026-09', 'XLSX')).toBe('reporte-mensual_2026-09.xlsx')
    expect(reportFileName('2026-09', 'PDF')).toBe('reporte-mensual_2026-09.pdf')
    expect(pdfText('altas − bajas')).toBe('altas - bajas')
  })

  it('builds an Excel with the figures, the 12-month series with its chart and every movement (CA-02)', async () => {
    const file = await buildExcel(september, movements, chart)
    const data = await bytes(file)
    const book = XLSX.read(data, { type: 'array' })

    expect(book.SheetNames).toEqual(['Resumen', 'Gráfico', 'Movimientos'])
    const summary = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets.Resumen, { header: 1 })
    expect(summary).toEqual(expect.arrayContaining([
      ['Mes', 'Septiembre 2026'],
      ['Generado el', '01 oct 2026, 06:00'],
      ['Total de colaboradores', 161, 'al cierre de septiembre'],
      ['Altas', 3, 'no estaban en el reporte de agosto'],
      ['Bajas', 3, 'quedaron Sin proyecto en el mes'],
      ['Variación neta', 0, 'altas − bajas'],
    ]))
    const series = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets['Gráfico'], { header: 1 })
    expect(series).toHaveLength(13)
    expect(series[11]).toEqual(['Septiembre 2026', 3, 3])
    expect(series[12]).toEqual(['Octubre 2026', undefined, undefined, 'sin reporte'])
    const table = XLSX.utils.sheet_to_json<unknown[]>(book.Sheets.Movimientos, { header: 1 })
    expect(table[0]).toEqual(['Movimientos de septiembre (6 registros)'])
    expect(table).toHaveLength(8)
    expect(table[2]).toEqual(movementRow(movements[0]))
    expect(unzipSync(data)['xl/media/image1.png']).toEqual(chart.png)
    expect(strFromU8(unzipSync(data)['xl/worksheets/sheet2.xml'])).toContain('<drawing r:id="rId1"/>')
    expect(file.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  })

  it('builds a PDF with the figures, the chart and the movements (CA-02)', async () => {
    const source = await pdfSource(await buildPdf(september, movements, chart))

    expect(source.startsWith('%PDF-')).toBe(true)
    expect(source).toContain('(Reporte mensual de ingresos y salidas)')
    expect(source).toContain('(TOTAL DE COLABORADORES)')
    expect(source).toContain('(161)')
    expect(source).toContain('/Subtype /Image')
    expect(source).toContain('(Movimientos de septiembre \\(6 registros\\))')
    expect(source).toContain('(TIGO')
    expect(source).toContain('(Página 1 de 1)')
  })

  it('pages a long PDF and repeats the table header', async () => {
    const many = Array.from({ length: 120 }, (_, index) => movement(index))
    const source = await pdfSource(await buildPdf({ ...september, netChange: -2 }, many, chart))

    expect(source).toContain('(-2)')
    expect(source).toMatch(/\(Página 1 de [3-9]\)/)
    expect(source.match(/\(Colaborador\)/g)?.length).toBeGreaterThan(2)
  })

  it('says so in the PDF when the month had no movements', async () => {
    const source = await pdfSource(await buildPdf(september, [], chart))
    expect(source).toContain('(No hubo altas ni bajas en septiembre.)')
  })
})

describe('downloadMonthlyReport', () => {
  function deps(overrides: Partial<MonthlyReportsApi> = {}) {
    const order: string[] = []
    const api: MonthlyReportsApi = {
      ...monthlyReportsMock,
      recordDownload: vi.fn(async () => {
        order.push('record')
      }),
      ...overrides,
    }
    const save = vi.fn(() => {
      order.push('save')
    })
    const drawChart = vi.fn(() => chart)
    return { api, save, drawChart, order }
  }

  it('records the download in the audit log before handing over the file (CA-03)', async () => {
    const { api, save, drawChart, order } = deps()

    await downloadMonthlyReport(september, 'PDF', { api, save, drawChart })

    expect(drawChart).toHaveBeenCalledWith(september.series, '2026-09')
    expect(api.recordDownload).toHaveBeenCalledWith('2026-09', 'PDF')
    expect(save).toHaveBeenCalledWith(expect.any(Blob), 'reporte-mensual_2026-09.pdf')
    expect(order).toEqual(['record', 'save'])
  })

  it('builds the Excel for XLSX', async () => {
    const { api, save, drawChart } = deps()

    await downloadMonthlyReport(september, 'XLSX', { api, save, drawChart })

    expect(api.recordDownload).toHaveBeenCalledWith('2026-09', 'XLSX')
    expect(save).toHaveBeenCalledWith(expect.any(Blob), 'reporte-mensual_2026-09.xlsx')
  })

  it('hands over nothing if the download could not be recorded', async () => {
    const { api, save, drawChart } = deps({ recordDownload: vi.fn(async () => { throw new Error('down') }) })

    await expect(downloadMonthlyReport(september, 'XLSX', { api, save, drawChart })).rejects.toThrow('down')
    expect(save).not.toHaveBeenCalled()
  })
})
