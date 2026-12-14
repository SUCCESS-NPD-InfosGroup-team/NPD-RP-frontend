import { test, expect } from './support/test'

/**
 * SCRUM-272 · E2E del historial del colaborador (SCRUM-102, 60, 61, 62, 63): línea de tiempo con su entrada
 * automática de rol, «Registrar entrada» para evaluación, reconocimiento e incidente, filtros por tipo y
 * permisos (Sales / Customer Success solo lee; Guest no entra).
 */
const ASSIGNED = 1001 // Ana Zúñiga

test.describe('Recursos · historial del colaborador', () => {
  test('E2E-HIS-01 abre el historial desde el detalle con el cambio de rol inicial', async ({ page, open, api }) => {
    await open('/recursos')
    await page.getByLabel('Buscar').fill('2001')
    await page.getByRole('button', { name: /^Ver detalle de Ana Zúñiga/ }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Historial' }).click()

    await expect(page).toHaveURL(new RegExp(`/recursos/${ASSIGNED}/historial$`))
    const timeline = page.getByRole('region', { name: 'Historial del colaborador' })
    await expect(timeline).toContainText('QA Funcional')
    await expect(page.getByRole('complementary', { name: 'Resumen del historial' })).toBeVisible()
    expect(api.callsTo('GET', new RegExp(`^/history/resources/${ASSIGNED}/timeline$`)).length).toBeGreaterThan(0)
  })

  test('E2E-HIS-02 registra un reconocimiento y aparece en la línea de tiempo', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/historial`)
    await page.getByRole('button', { name: 'Registrar entrada' }).click()
    const drawer = page.getByRole('dialog', { name: 'Registrar entrada' })
    await drawer.getByRole('group', { name: 'Tipo de registro' }).getByRole('button', { name: 'Reconocimiento' }).click()

    await drawer.getByRole('button', { name: /Registrar|Guardar/ }).last().click()
    expect(api.callsTo('POST', /\/recognitions$/)).toHaveLength(0)

    await drawer.getByLabel('Título *').fill('Liderazgo en liberación crítica')
    await drawer.getByLabel('Descripción *').fill('Coordinó la salida a producción del fin de semana.')
    await drawer.getByRole('button', { name: /Registrar|Guardar/ }).last().click()

    await expect(drawer).toHaveCount(0)
    const [post] = api.callsTo('POST', new RegExp(`^/history/resources/${ASSIGNED}/recognitions$`))
    expect(post.body).toEqual({ title: 'Liderazgo en liberación crítica', description: 'Coordinó la salida a producción del fin de semana.' })
    await expect(page.getByRole('region', { name: 'Historial del colaborador' })).toContainText('Liderazgo en liberación crítica')
  })

  test('E2E-HIS-03 registra un incidente y una evaluación con sus campos', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/historial`)

    await page.getByRole('button', { name: 'Registrar entrada' }).click()
    let drawer = page.getByRole('dialog', { name: 'Registrar entrada' })
    await drawer.getByRole('group', { name: 'Tipo de registro' }).getByRole('button', { name: 'Incidente' }).click()
    await drawer.getByLabel('Título *').fill('Ausencia sin aviso')
    await drawer.getByLabel('Tipo de incidente *').selectOption('ATTENDANCE')
    await drawer.getByLabel('Severidad *').selectOption('MEDIUM')
    await drawer.getByLabel('Descripción *').fill('No se presentó a la reunión diaria con el cliente.')
    await drawer.getByRole('button', { name: /Registrar|Guardar/ }).last().click()
    await expect(drawer).toHaveCount(0)
    expect(api.callsTo('POST', /\/incidents$/)[0].body).toMatchObject({ type: 'ATTENDANCE', severity: 'MEDIUM', title: 'Ausencia sin aviso' })

    await page.getByRole('button', { name: 'Registrar entrada' }).click()
    drawer = page.getByRole('dialog', { name: 'Registrar entrada' })
    await drawer.getByRole('group', { name: 'Tipo de registro' }).getByRole('button', { name: 'Evaluación' }).click()
    await drawer.getByLabel('Talent Review *').selectOption({ label: 'Alto desempeño' })
    await drawer.getByLabel('Calificación (1 a 5) *').selectOption('4')
    await drawer.getByRole('button', { name: /Registrar|Guardar/ }).last().click()
    await expect(drawer).toHaveCount(0)
    expect(api.callsTo('POST', /\/evaluations$/)[0].body).toMatchObject({ talentReviewId: 1, rating: 4 })
  })

  test('E2E-HIS-04 filtra la línea de tiempo por tipo', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/historial`)
    await expect(page.getByRole('region', { name: 'Historial del colaborador' })).toContainText('QA Funcional')

    await page.getByRole('group', { name: 'Tipo de entrada' }).getByRole('button', { name: /Incidente/ }).click()
    await expect.poll(() => api.callsTo('GET', /\/timeline$/).some((call) => call.params.get('type') === 'INCIDENT')).toBe(true)
    await expect(page.getByRole('region', { name: 'Historial del colaborador' })).not.toContainText('QA Funcional')
  })

  test('E2E-HIS-05 customer-success lee el historial pero no registra entradas', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/historial`, 'customer-success')
    await expect(page.getByRole('region', { name: 'Historial del colaborador' })).toContainText('QA Funcional')
    await expect(page.getByRole('button', { name: 'Registrar entrada' })).toHaveCount(0)
    expect(api.callsTo('POST', /^\/history\//)).toHaveLength(0)
  })

  test('E2E-HIS-06 guest no entra al historial', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/historial`, 'guest')
    await expect(page.getByRole('heading', { name: 'No tienes acceso a esta pantalla' })).toBeVisible()
    expect(api.callsTo('GET', /\/timeline$/)).toHaveLength(0)
  })
})
