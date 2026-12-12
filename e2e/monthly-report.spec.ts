import { test, expect } from './support/test'

/**
 * SCRUM-104 · Tablero › Reporte mensual (HU-02, frontend SCRUM-266, backend SCRUM-265).
 * La API simulada sigue el contrato de GET /reports/monthly, /{period} y /{period}/movements.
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
})
