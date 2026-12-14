import { test, expect } from './support/test'

/** SCRUM-261 · Tablero: panel «Vencimientos próximos» (HE-07-HU-03) con los datos de SCRUM-260 */
test.describe('Tablero · vencimientos próximos', () => {
  test('E2E-VEN-01 lista los vencimientos con su tipo y coincide con la tarjeta (CA-01, CA-02)', async ({ page, open, api }) => {
    await open('/tablero')

    const panel = page.getByRole('region', { name: /Vencimientos próximos/ })
    await expect(panel).toBeVisible()
    const rows = panel.getByRole('listitem')
    await expect(rows).toHaveCount(2)

    await expect(rows.nth(0)).toContainText('Fin de probatoria')
    await expect(rows.nth(0)).toContainText('Iván Castrellón')
    await expect(rows.nth(0)).toContainText('D-3')
    await expect(rows.nth(1)).toContainText('Fin de contrato')
    await expect(rows.nth(1)).toContainText('Programa de automatización (DEYEL)')
    await expect(rows.nth(1)).toContainText('2 colaboradores · BANESCO')

    // La tarjeta «Vencen en 30 días» y el panel salen de la misma respuesta
    const card = page.getByRole('article').filter({ hasText: 'Vencen en 30 días' })
    await expect(card).toContainText('2')
    await expect(panel.getByLabel('2 vencimientos')).toBeVisible()
    // Una sola fuente: el resumen del Tablero, sin llamadas a la lista de Arribos
    expect(api.callsTo('GET', /^\/insights\/dashboard\/summary$/).length).toBeGreaterThan(0)
    expect(api.callsTo('GET', /upcoming-events/)).toHaveLength(0)
  })

  test('E2E-VEN-02 sin vencimientos muestra el mensaje y no una lista (CA-05)', async ({ page, open, api }) => {
    api.upcomingEnds = []
    await open('/tablero')

    const panel = page.getByRole('region', { name: /Vencimientos próximos/ })
    await expect(panel.getByText('Nada vence en los próximos 30 días.')).toBeVisible()
    await expect(panel.getByRole('list')).toHaveCount(0)
  })

  test('E2E-VEN-03 una lista larga hace scroll dentro del panel (CA-06)', async ({ page, open, api }) => {
    const [first] = api.upcomingEnds as Array<Record<string, unknown>>
    api.upcomingEnds = Array.from({ length: 30 }, (_, index) => ({ ...first, id: `PROBATION_END-${index}` }))
    await open('/tablero')

    const list = page.getByRole('list', { name: 'Vencimientos ordenados por fecha' })
    await expect(list.getByRole('listitem')).toHaveCount(30)
    const scrolls = await list.evaluate((element) => element.scrollHeight > element.clientHeight)
    expect(scrolls).toBe(true)
  })

  test('E2E-VEN-04 enlaza a Arribos próximos (CA-07)', async ({ page, open }) => {
    await open('/tablero')

    await expect(page.getByRole('link', { name: 'Ver todos en Arribos' })).toHaveAttribute('href', '/arribos-proximos')
  })
})
