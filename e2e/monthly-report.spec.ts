import * as XLSX from 'xlsx'
import { test, expect } from './support/test'

/** SCRUM-275 · Tablero: reporte mensual de ingresos y salidas */
test.describe('Tablero · reporte mensual', () => {
  test('E2E-REP-01 muestra historial, detalle del mes y pide el Excel del mes', async ({ page, open, api }) => {
    await open('/tablero/reporte-mensual')

    // Se registra DESPUÉS de open(): el último page.route tiene prioridad sobre el de fakeApi
    // ('**/api/v1/**'). Coincide con …/reports/monthly/2026-11/file?format=xlsx pero NO con el
    // detalle JSON (…/2026-11), que sigue atendiendo fakeApi.
    await page.route(
      (url) => /\/reports\/monthly\/2026-11(\/.+|\?.+)/.test(url.pathname + url.search),
      async (route) => {
        const workbook = XLSX.utils.book_new()
        XLSX.utils.book_append_sheet(
          workbook,
          XLSX.utils.json_to_sheet([{ 'Número empleado': '1324', Nombre: 'Laura Arango Morales' }]),
          'Ingresos',
        )
        XLSX.utils.book_append_sheet(
          workbook,
          XLSX.utils.json_to_sheet([{ 'Número empleado': '1138', Nombre: 'Daniela Lozano Peña' }]),
          'Salidas',
        )
        const raw = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer
        await route.fulfill({
          status: 200,
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          headers: {
            'Content-Disposition': 'attachment; filename="reporte-mensual-2026-11.xlsx"',
            'Access-Control-Expose-Headers': 'Content-Disposition',
          },
          body: new Uint8Array(raw),
        })
      },
    )

    await expect(
      page.getByRole('heading', { name: 'Tablero — Reporte mensual de ingresos y salidas' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Noviembre 2026 (2026-11)' })).toBeVisible()
    await expect(page.getByText('Laura Arango Morales')).toBeVisible()
    await expect(page.getByText('Daniela Lozano Peña')).toBeVisible()

    const downloadButton = page.getByRole('button', { name: 'Descargar reporte-mensual-2026-11.xlsx' })
    await expect(downloadButton).toBeEnabled()

    // NOTA: aquí se verifica que el botón pida el archivo correcto (mes y formato), no que el
    // navegador lo guarde. En esta configuración Chromium no emite el evento "download" para la
    // respuesta simulada, así que no se afirma sobre el guardado del archivo.
    const [fileRequest] = await Promise.all([
      page.waitForRequest(
        (request) => request.method() === 'GET' && /\/reports\/monthly\/2026-11\/file\?format=xlsx$/.test(request.url()),
      ),
      downloadButton.click(),
    ])
    expect(fileRequest.url()).toContain('format=xlsx')

    expect(api.callsTo('GET', /^\/planner\/api\/v1\/reports\/monthly$/).length).toBeGreaterThan(0)
    expect(api.callsTo('GET', /^\/planner\/api\/v1\/reports\/monthly\/2026-11$/).length).toBeGreaterThan(0)
  })

  test('E2E-REP-02 muestra mes sin movimientos, primer reporte y alerta en mes fallido', async ({ page, open }) => {
    await open('/tablero/reporte-mensual')

    await page.getByRole('button', { name: 'Septiembre 2026 (2026-09)' }).click()
    await expect(
      page.getByText('No se registraron ingresos ni salidas durante este mes.'),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Agosto 2026 (2026-08)' }).click()
    await expect(
      page.getByText('Este es el primer reporte registrado (sin mes previo de comparación, ingresos en 0).'),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Octubre 2026 (2026-10)' }).click()
    await expect(page.getByRole('alert')).toContainText(
      'No se pudo completar la generación automática del reporte de octubre.',
    )
  })

  test('E2E-REP-03 si falla la carga del historial muestra alerta y permite reintentar', async ({ page, open, api }) => {
    api.fail(/^GET \/planner\/api\/v1\/reports\/monthly$/, 500, { code: 'INTERNAL', detail: 'Error simulado' }, 99)
    await open('/tablero/reporte-mensual')

    const alert = page.getByRole('alert')
    await expect(alert).toBeVisible()

    api.clearFailures()
    await alert.getByRole('button', { name: 'Reintentar' }).click()
    await expect(page.getByRole('button', { name: 'Noviembre 2026 (2026-11)' })).toBeVisible()
  })
})