import { test, expect } from './support/test'
import type { FakeApi } from './support/fakeApi'

/**
 * SCRUM-271 · E2E de cambio de proyecto y Líderes NPD: «Cambiar de proyecto» al editar (SCRUM-125, CA-09),
 * «Quitar del proyecto» desde el detalle de alguien pendiente de confirmación (SCRUM-220, 237) y el registro
 * de un Líder NPD (SCRUM-242), con las restricciones por rol.
 */
const ASSIGNED = 1001 // Ana Zúñiga, N° 2001, BANESCO · DEYEL

/** Primera persona activa con la asignación vencida (situación «Pendiente de confirmación») */
function pendingResource(api: FakeApi) {
  const resource = api.resources.find((item) => item.status !== 'BAJA' && item.projectId !== null && item.projectId !== 31
    && item.assignmentEnd !== null && item.assignmentEnd < '2026-11-19')
  if (!resource) throw new Error('La API simulada no tiene a nadie pendiente de confirmación')
  return resource
}

test.describe('Recursos · cambio de proyecto y Líderes NPD', () => {
  test('E2E-PRJ-01 «Cambiar de proyecto» avisa que sale del proyecto y guarda el nuevo con PUT', async ({ page, open, api }) => {
    await open(`/recursos/${ASSIGNED}/editar`)
    await expect(page.getByLabel('Nombre de empleado *')).toHaveValue('Ana Zúñiga')

    await page.getByRole('button', { name: 'Cambiar de proyecto' }).click()
    const picker = page.getByRole('dialog').filter({ has: page.getByRole('radio') })
    await picker.getByRole('radio', { name: /Check-in Web/ }).check()
    await picker.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByText(/Saldrá de/)).toContainText('DEYEL')
    await page.getByRole('button', { name: 'Guardar cambios' }).click()

    await expect(page).toHaveURL(/\/recursos$/)
    const put = api.callsTo('PUT', new RegExp(`^/planner/resources/${ASSIGNED}$`))
    expect(put).toHaveLength(1)
    expect(put[0].body).toMatchObject({ version: 1, assignment: { projectId: 21 } })
    expect(api.resources.find((item) => item.id === ASSIGNED)?.projectId).toBe(21)
  })

  test('E2E-PRJ-02 «Quitar del proyecto» pide motivo y fecha y deja a la persona en Baja', async ({ page, open, api }) => {
    const pending = pendingResource(api)
    await open('/recursos')
    await page.getByLabel('Buscar').fill(pending.employeeNumber)
    await page.getByRole('button', { name: new RegExp(`^Ver detalle de ${pending.name}`) }).first().click()

    const detail = page.getByRole('dialog')
    await detail.getByRole('button', { name: 'Quitar del proyecto' }).click()
    const modal = page.getByRole('dialog').filter({ has: page.getByLabel('Motivo de desvinculación *') })
    await modal.getByRole('button', { name: /Quitar del proyecto|Confirmar/ }).last().click()
    await expect(modal.getByText(/motivo/i).first()).toBeVisible()
    expect(api.callsTo('POST', /\/termination$/)).toHaveLength(0)

    await modal.getByLabel('Motivo de desvinculación *').selectOption({ label: 'Fin de contrato' })
    await modal.getByRole('button', { name: /Quitar del proyecto|Confirmar/ }).last().click()

    await expect.poll(() => api.callsTo('POST', new RegExp(`^/planner/resources/${pending.id}/termination$`)).length).toBe(1)
    const [call] = api.callsTo('POST', new RegExp(`^/planner/resources/${pending.id}/termination$`))
    expect(call.body).toMatchObject({ version: pending.version - 1, termination: { reasonId: 2 } })
    expect(api.resources.find((item) => item.id === pending.id)).toMatchObject({ status: 'BAJA', projectId: null })
  })

  test('E2E-PRJ-03 registra un Líder NPD solo con los datos del empleado', async ({ page, open, api }) => {
    await open('/recursos/nuevo/lider-npd')
    const form = page.getByRole('form', { name: 'Registrar Líder NPD' })
    await expect(form).toBeVisible()

    await form.getByRole('button', { name: 'Registrar Líder NPD' }).click()
    expect(api.callsTo('POST', /^\/planner\/resources\/npd-leads$/)).toHaveLength(0)

    await form.getByLabel('N° de empleado *').fill('7801')
    await form.getByLabel('Nombre de empleado *').fill('Líder E2E')
    await form.getByLabel('Correo del recurso').fill('lider.e2e@infosgroup.com')
    await form.getByLabel('Posición en Infosgroup *').selectOption({ index: 1 })
    await form.getByLabel('Modalidad laboral *').selectOption({ index: 1 })
    await form.getByLabel('Género *').selectOption({ index: 1 })
    await form.getByLabel('Fecha de inicio de contrato *').fill('01/12/2026')
    await form.getByRole('button', { name: 'Registrar Líder NPD' }).click()

    await expect(page).toHaveURL(/\/recursos$/)
    const [post] = api.callsTo('POST', /^\/planner\/resources\/npd-leads$/)
    expect(post.body).toMatchObject({ employeeNumber: '7801', name: 'Líder E2E', email: 'lider.e2e@infosgroup.com', hireDate: '2026-12-01' })
    expect(post.body).not.toHaveProperty('assignment')
    expect(api.resources.find((item) => item.employeeNumber === '7801')).toMatchObject({ npdLead: true, projectId: null })
  })

  for (const role of ['customer-success', 'guest'] as const) {
    test(`E2E-PRJ-04 ${role}: no puede registrar líderes ni quitar del proyecto`, async ({ page, open, api }) => {
      const pending = pendingResource(api)
      await open('/recursos/nuevo/lider-npd', role)
      await expect(page.getByRole('heading', { name: 'No tienes acceso a esta pantalla' })).toBeVisible()

      await page.goto('/recursos')
      await page.getByLabel('Buscar').fill(pending.employeeNumber)
      await page.getByRole('button', { name: new RegExp(`^Ver detalle de ${pending.name}`) }).first().click()
      await expect(page.getByRole('dialog').getByRole('button', { name: 'Quitar del proyecto' })).toHaveCount(0)
      expect(api.callsTo('POST', /\/(termination|npd-leads)$/)).toHaveLength(0)
    })
  }
})
