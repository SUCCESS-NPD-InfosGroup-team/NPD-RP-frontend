import { test, expect } from './support/test'

/**
 * SCRUM-273 · E2E del Tablero (SCRUM-107, 108, 109): tarjetas, gráficas por cliente, estado, situación y rol,
 * error con reintento y permisos. El panel de vencimientos está en dashboard-upcoming-ends.spec.ts.
 * La API simulada calcula el resumen con los mismos recursos que sirve el roster.
 */
test.describe('Tablero · resumen', () => {
  test('E2E-TAB-01 las tarjetas coinciden con el roster de Recursos', async ({ page, open }) => {
    await open('/recursos')
    const range = page.getByText(/^1–25 de \d+ colaboradores$/).first()
    await expect(range).toBeVisible()
    const rosterTotal = Number((await range.innerText()).match(/de (\d+) colaboradores/)?.[1])

    await page.getByRole('link', { name: 'Tablero' }).click()
    const card = (label: string) => page.getByRole('article').filter({ has: page.getByRole('heading', { name: label }) })

    await expect(card('Recursos activos')).toContainText(String(rosterTotal))
    // «en N clientes» de la primera tarjeta es el mismo número de la tarjeta Clientes
    const clients = (await card('Clientes').locator('.dashboard-card__value').innerText()).trim()
    await expect(card('Recursos activos')).toContainText(`en ${clients} clientes`)
    await expect(card('Vencen en 30 días')).toContainText('2')
    await expect(card('Rol no especificado')).toContainText(/% de los recursos/)
  })

  test('E2E-TAB-02 muestra las gráficas por cliente, estado, situación y rol con sus valores', async ({ page, open }) => {
    await open('/tablero')

    await expect(page.getByRole('heading', { name: 'Recursos por cliente' })).toBeVisible()
    await expect(page.getByRole('img', { name: /Recursos por estado: Activo: \d+; Licencia: \d+; Baja: \d+/ })).toBeVisible()
    await expect(page.getByRole('img', { name: /Recursos por situación: Asignado: \d+; Sin proyecto: \d+/ })).toBeVisible()
    await expect(page.getByRole('img', { name: /Recursos por rol: QA Funcional: \d+; QA Automatizador: \d+; No especificado: \d+/ })).toBeVisible()

    // La suma por estado es el total de registros, también los de Baja
    const status = await page.getByRole('img', { name: /Recursos por estado/ }).getAttribute('aria-label')
    const total = [...(status ?? '').matchAll(/: (\d+)/g)].reduce((sum, [, value]) => sum + Number(value), 0)
    expect(total).toBeGreaterThan(130)
  })

  test('E2E-TAB-05 la distribución por género suma los recursos activos y no abre listas (SCRUM-110)', async ({ page, open, api }) => {
    await open('/tablero')

    const chart = page.getByRole('img', { name: /^Distribución por género: Femenino: \d+ \(\d+ %\); Masculino: \d+ \(\d+ %\); No especificado: 0 \(0 %\)$/ })
    await expect(chart).toBeVisible()
    const label = (await chart.getAttribute('aria-label')) ?? ''
    const total = [...label.matchAll(/: (\d+) \(/g)].reduce((sum, [, value]) => sum + Number(value), 0)
    const active = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Recursos activos' }) })
    await expect(active.locator('.dashboard-card__value')).toHaveText(String(total))

    // Solo datos agregados: hacer clic en un segmento no abre nada ni pide personas
    const calls = api.callsTo('GET', /.*/).length
    await chart.click({ position: { x: 66, y: 8 } })
    await expect(page.getByRole('dialog')).toHaveCount(0)
    expect(api.callsTo('GET', /.*/)).toHaveLength(calls)
  })

  test('E2E-TAB-03 si falla la carga muestra el error y deja reintentar', async ({ page, open, api }) => {
    api.fail(/^GET \/insights\/dashboard\/summary$/, 500, { code: 'INTERNAL', detail: 'Error simulado' }, 99)
    await open('/tablero')

    await expect(page.getByText('No se pudo cargar el Tablero.')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Recursos por estado' })).toHaveCount(0)

    api.clearFailures()
    await page.getByRole('button', { name: 'Reintentar' }).click()
    await expect(page.getByRole('heading', { name: 'Recursos por estado' })).toBeVisible()
  })

  for (const role of ['customer-success', 'guest'] as const) {
    test(`E2E-TAB-04 ${role}: no ve el Tablero en el menú ni puede abrirlo`, async ({ page, open, api }) => {
      await open('/tablero', role)

      await expect(page.getByRole('heading', { name: 'No tienes acceso a esta pantalla' })).toBeVisible()
      await expect(page.getByRole('navigation').getByRole('link', { name: 'Tablero' })).toHaveCount(0)
      expect(api.callsTo('GET', /^\/insights\//)).toHaveLength(0)

      await page.goto('/tablero/reporte-mensual')
      await expect(page.getByRole('heading', { name: 'No tienes acceso a esta pantalla' })).toBeVisible()
      expect(api.callsTo('GET', /^\/reports\//)).toHaveLength(0)
    })
  }
})
