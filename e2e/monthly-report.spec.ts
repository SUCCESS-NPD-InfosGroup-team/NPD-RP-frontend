import { readFile } from 'node:fs/promises'
import * as XLSX from 'xlsx'
import { test, expect } from './support/test'

/**
 * SCRUM-104 · Tablero › Reporte mensual (HU-02, frontend SCRUM-266, backend SCRUM-265).
 * La API simulada sigue el contrato de GET /reports/monthly, /{period} y /{period}/movements, y de
 * POST /{period}/downloads (SCRUM-105, HU-03).
 */
test.describe('Tablero · reporte mensual', () => {
  test('E2E-REP-01 abre el último mes generado con cifras, gráfico y movimientos (CA-01, CA-05)', async ({ page, open, api }) => {
    await open('/tablero/reporte-mensual')

    const month = page.getByRole('combobox', { name: 'Mes' })
    await expect(month).toHaveValue('2026-11')
    await expect(page.getByText(/^Generado el 01 dic 2026/)).toBeVisible()

    const figures = page.locator('.monthly-report__figures')
    await expect(figures).toContainText('Total de colaboradores51')
    await expect(figures).toContainText('Altas3')
    await expect(figures).toContainText('Bajas2')
    await expect(figures).toContainText('Variación neta+1')
    await expect(figures).toContainText('no estaban en el reporte de octubre')

    await expect(page.getByRole('img', { name: /Noviembre 2026: 3 altas, 2 bajas/ })).toBeVisible()
    await expect(page.getByText('Últimos 12 meses · noviembre resaltado')).toBeVisible()

    const table = page.getByRole('table')
    await expect(table.getByRole('row')).toHaveCount(6)
    await expect(table).toContainText('Laura Arango Morales #1324')
    await expect(table).toContainText('Estado Baja · Renuncia voluntaria')
    await expect(page.getByText('5 registros')).toBeVisible()

    expect(api.callsTo('GET', /^\/reports\/monthly$/).length).toBeGreaterThan(0)
    expect(api.callsTo('GET', /^\/reports\/monthly\/2026-11\/movements$/).length).toBeGreaterThan(0)
  })

  test('E2E-REP-02 mes fallido, mes sin movimientos y primer reporte (CA-02)', async ({ page, open }) => {
    await open('/tablero/reporte-mensual')
    const month = page.getByRole('combobox', { name: 'Mes' })
    await expect(month).toHaveValue('2026-11')

    await month.selectOption('2026-10')
    await expect(page.getByRole('alert')).toContainText('No se pudo generar el reporte de octubre')
    await expect(page.getByRole('alert')).toContainText('Se reintenta automáticamente cada hora.')
    await expect(page.getByText('Falló la generación')).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)

    await month.selectOption('2026-09')
    await expect(page.getByText('No hubo altas ni bajas en septiembre.')).toBeVisible()

    await month.selectOption('2026-08')
    await expect(page.getByText('primer reporte: sin mes anterior para comparar')).toBeVisible()
    await expect(page.getByRole('table')).toContainText('Proyecto desactivado')
  })

  test('E2E-REP-03 si falla la carga de los meses muestra alerta y permite reintentar', async ({ page, open, api }) => {
    api.fail(/^GET \/reports\/monthly$/, 500, { code: 'INTERNAL', detail: 'Error simulado' }, 99)
    await open('/tablero/reporte-mensual')

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('No se pudieron cargar los meses del reporte mensual.')

    api.clearFailures()
    await alert.getByRole('button', { name: 'Reintentar' }).click()
    await expect(page.getByRole('combobox', { name: 'Mes' })).toHaveValue('2026-11')
  })

  test('E2E-REP-04 descarga el mes en Excel y PDF con las cifras de la pantalla y deja la auditoría (HU-03)', async ({ page, open, api }) => {
    await open('/tablero/reporte-mensual')
    await expect(page.getByRole('combobox', { name: 'Mes' })).toHaveValue('2026-11')
    await expect(page.locator('.monthly-report__figures')).toContainText('Total de colaboradores51')

    const excelDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar Excel' }).click()
    const excel = await excelDownload
    expect(excel.suggestedFilename()).toBe('reporte-mensual_2026-11.xlsx')
    const book = XLSX.read(await readFile(await excel.path()), { type: 'buffer' })
    expect(book.SheetNames).toEqual(['Resumen', 'Gráfico', 'Movimientos'])
    expect(XLSX.utils.sheet_to_json(book.Sheets.Resumen, { header: 1 })).toEqual(expect.arrayContaining([
      ['Total de colaboradores', 51, 'al cierre de noviembre'],
      ['Altas', 3, 'no estaban en el reporte de octubre'],
      ['Bajas', 2, 'quedaron Sin proyecto en el mes'],
      ['Variación neta', 1, 'altas − bajas'],
    ]))
    expect(XLSX.utils.sheet_to_json(book.Sheets['Gráfico'], { header: 1 })).toContainEqual(['Noviembre 2026', 3, 2])
    const movements = XLSX.utils.sheet_to_json<string[]>(book.Sheets.Movimientos, { header: 1 })
    expect(movements[0]).toEqual(['Movimientos de noviembre (5 registros)'])
    expect(movements.flat()).toContain('Laura Arango Morales #1324')

    const pdfDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Descargar PDF' }).click()
    const pdf = await pdfDownload
    expect(pdf.suggestedFilename()).toBe('reporte-mensual_2026-11.pdf')
    const source = (await readFile(await pdf.path())).toString('latin1')
    expect(source.startsWith('%PDF-')).toBe(true)
    expect(source).toContain('(51) Tj')
    expect(source).toContain('/Subtype /Image')
    expect(source.length).toBeLessThan(500_000)

    const records = api.callsTo('POST', /^\/reports\/monthly\/2026-11\/downloads$/)
    expect(records.map((call) => call.body)).toEqual([{ format: 'XLSX' }, { format: 'PDF' }])
  })

  test('E2E-REP-05 sin registro en la auditoría no se descarga nada', async ({ page, open, api }) => {
    await open('/tablero/reporte-mensual')
    await expect(page.getByRole('combobox', { name: 'Mes' })).toHaveValue('2026-11')
    api.fail(/^POST \/reports\/monthly\/2026-11\/downloads$/, 500)
    let downloaded = false
    page.on('download', () => { downloaded = true })

    await page.getByRole('button', { name: 'Descargar PDF' }).click()

    await expect(page.getByRole('alert')).toContainText('No se pudo descargar el reporte. Inténtalo de nuevo.')
    expect(downloaded).toBe(false)
  })

  test('E2E-REP-06 un mes sin generar no ofrece descarga', async ({ page, open }) => {
    await open('/tablero/reporte-mensual')
    const month = page.getByRole('combobox', { name: 'Mes' })
    await expect(month).toHaveValue('2026-11')
    await expect(page.getByRole('button', { name: 'Descargar Excel' })).toBeVisible()

    await month.selectOption('2026-10')
    await expect(page.getByText('Falló la generación')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Descargar/ })).toHaveCount(0)
  })
})
