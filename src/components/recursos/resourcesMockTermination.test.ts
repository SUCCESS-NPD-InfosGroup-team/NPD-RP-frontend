import { describe, expect, it } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import { resourcesMock } from '../../services/mocks/resources.mock'

async function createResource() {
  return resourcesMock.createResource({
    employeeNumber: `mock-termination-${Math.random()}`,
    name: 'Recurso de prueba',
    email: null,
    jobTitleId: null,
    positionId: 4,
    level: 3,
    businessUnitId: null,
    workModeId: 1,
    genderId: 1,
    talentReviewId: null,
    hireDate: '2026-01-01',
    onProbation: false,
    status: 'ACTIVO',
    termination: null,
    assignment: null,
  })
}

describe('resourcesMock.terminateResource', () => {
  it('lists the termination reasons', async () => {
    await expect(resourcesMock.getTerminationReasons()).resolves.toHaveLength(2)
  })

  it('moves the resource to Baja without project and bumps the version', async () => {
    const resource = await createResource()
    const saved = await resourcesMock.terminateResource(resource.id, { version: resource.version, termination: { date: '2026-12-04', reasonId: 1 } })

    expect(saved).toMatchObject({
      status: { code: 'BAJA' },
      situation: { code: 'SIN_PROYECTO' },
      assignment: null,
      termination: { date: '2026-12-04', reason: { id: 1, name: 'Renuncia' } },
      version: resource.version + 1,
    })
  })

  it('rejects unknown resources, stale versions and unknown reasons', async () => {
    const resource = await createResource()

    await expect(resourcesMock.terminateResource(-1, { version: 0, termination: { date: '2026-12-04', reasonId: 1 } }))
      .rejects.toMatchObject({ status: 404 })
    await expect(resourcesMock.terminateResource(resource.id, { version: 99, termination: { date: '2026-12-04', reasonId: 1 } }))
      .rejects.toMatchObject({ status: 409, code: 'CONCURRENT_MODIFICATION' })
    await expect(resourcesMock.terminateResource(resource.id, { version: resource.version, termination: { date: '2026-12-04', reasonId: 99 } }))
      .rejects.toBeInstanceOf(ApiRequestError)
  })
})
