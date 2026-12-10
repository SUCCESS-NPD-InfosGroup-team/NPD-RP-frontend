import { describe, expect, it } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import { resourcesMock } from '../../services/mocks/resources.mock'
import type { ExtendEndDateRequest, ResourceResponse } from '../../services/resources.types'

let resourceNumber = 0

async function createPendingResource(): Promise<ResourceResponse> {
  const resource = await resourcesMock.createResource({
    employeeNumber: `mock-end-date-${++resourceNumber}`,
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
  resource.situation = { code: 'PENDIENTE_CONFIRMACION', label: 'Pendiente de confirmación' }
  resource.assignment = {
    client: { id: 1, name: 'Cliente mock' },
    project: { id: 2, name: 'Proyecto mock', contractEndDate: null },
    leader: null,
    clientRole: null,
    equipment: null,
    endDate: '2026-11-30',
    indefinite: false,
    clientContactEmail: null,
    daysToEndDate: -3,
  }
  return resource
}

describe('resources mock end-date extension', () => {
  it('returns the updated assignment for a finite date and for an indefinite extension', async () => {
    const finiteResource = await createPendingResource()
    const finite = await resourcesMock.extendEndDate(finiteResource.id, {
      version: finiteResource.version,
      endDate: '2099-12-31',
    })
    expect(finite.situation.code).toBe('ASIGNADO')
    expect(finite.assignment).toMatchObject({
      endDate: '2099-12-31',
      indefinite: false,
    })
    expect(finite.version).toBe(finiteResource.version + 1)

    const indefiniteResource = await createPendingResource()
    const indefinite = await resourcesMock.extendEndDate(indefiniteResource.id, {
      version: indefiniteResource.version,
      indefinite: true,
    })
    expect(indefinite.assignment).toMatchObject({ endDate: null, indefinite: true, daysToEndDate: null })
  })

  it('matches validation and conflict responses for invalid or stale requests', async () => {
    const resource = await createPendingResource()

    await expect(resourcesMock.extendEndDate(resource.id, { version: resource.version }))
      .rejects.toMatchObject({ status: 400, code: 'VALIDATION_FAILED', errors: [{ code: 'REQUIRED' }] })
    await expect(resourcesMock.extendEndDate(resource.id, {
      endDate: '2099-12-31',
    } as ExtendEndDateRequest)).rejects.toMatchObject({
      status: 400,
      errors: expect.arrayContaining([expect.objectContaining({ field: 'version', code: 'REQUIRED' })]),
    })
    await expect(resourcesMock.extendEndDate(resource.id, {
      version: resource.version,
      endDate: '2099-12-31',
      indefinite: true,
    })).rejects.toMatchObject({ status: 400, errors: [{ code: 'CONFLICTING_VALUES' }] })
    await expect(resourcesMock.extendEndDate(resource.id, {
      version: resource.version,
      endDate: '1900-01-01',
    })).rejects.toMatchObject({ status: 400, errors: [{ code: 'DATE_IN_PAST' }] })
    await expect(resourcesMock.extendEndDate(resource.id, { version: 99, endDate: '2099-12-31' }))
      .rejects.toMatchObject({ status: 409, code: 'CONCURRENT_MODIFICATION' })
    await expect(resourcesMock.extendEndDate(-1, { version: 0, endDate: '2099-12-31' }))
      .rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' })
  })

  it('refuses to extend a resource that is no longer pending confirmation', async () => {
    const resource = await createPendingResource()
    resource.situation = { code: 'ASIGNADO', label: 'Asignado' }

    try {
      await resourcesMock.extendEndDate(resource.id, { version: resource.version, endDate: '2099-12-31' })
      throw new Error('Expected the mock service to reject the request')
    } catch (cause) {
      expect(cause).toBeInstanceOf(ApiRequestError)
      expect(cause).toMatchObject({ status: 409, code: 'NOT_PENDING_CONFIRMATION' })
    }

    const withoutAssignment = await createPendingResource()
    withoutAssignment.assignment = null
    await expect(resourcesMock.extendEndDate(withoutAssignment.id, {
      version: withoutAssignment.version,
      endDate: '2099-12-31',
    })).rejects.toMatchObject({ status: 409, code: 'NOT_PENDING_CONFIRMATION' })

    const terminated = await createPendingResource()
    terminated.status = { code: 'BAJA', label: 'Baja' }
    await expect(resourcesMock.extendEndDate(terminated.id, {
      version: terminated.version,
      endDate: '2099-12-31',
    })).rejects.toMatchObject({ status: 409, code: 'NOT_PENDING_CONFIRMATION' })
  })
})
