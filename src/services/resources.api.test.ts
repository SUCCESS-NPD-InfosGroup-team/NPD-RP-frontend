import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { clearCatalogsCache, resourcesApi } from './resources.api'
import type { ResourceRequest } from './resources.types'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))

const mockedApiFetch = vi.mocked(apiFetch)

const request: ResourceRequest = {
  employeeNumber: '1045',
  name: 'Ana Torres',
  email: null,
  jobTitleId: null,
  positionId: 4,
  level: 3,
  businessUnitId: null,
  workModeId: 1,
  genderId: 1,
  talentReviewId: null,
  hireDate: '2026-08-03',
  onProbation: true,
  status: 'ACTIVO',
  termination: null,
  assignment: null,
}

describe('resourcesApi', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset()
    clearCatalogsCache()
  })

  it('posts the resource request', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({ id: 1102, name: 'Ana Torres' }), { status: 201 }))
    await expect(resourcesApi.createResource(request)).resolves.toMatchObject({ id: 1102 })
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(request),
    }))
  })

  it('translates a duplicate employee number into ApiRequestError', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'EMPLOYEE_NUMBER_TAKEN',
      detail: 'El N° 1045 ya está registrado (Ana Torres).',
      existingResourceId: 1045,
      existingResourceName: 'Ana Torres',
    }), { status: 409 }))
    await expect(resourcesApi.createResource(request)).rejects.toMatchObject({
      status: 409,
      code: 'EMPLOYEE_NUMBER_TAKEN',
      existingResourceId: 1045,
      existingResourceName: 'Ana Torres',
    })
  })

  it('keeps the field errors of a validation failure', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'VALIDATION_FAILED',
      detail: 'No se guardó el registro.',
      errors: [{ field: 'assignment.leaderId', code: 'REQUIRED', message: 'Selecciona el líder NPD.' }],
    }), { status: 400 }))
    await expect(resourcesApi.createResource(request)).rejects.toMatchObject({
      errors: [{ field: 'assignment.leaderId', code: 'REQUIRED', message: 'Selecciona el líder NPD.' }],
    })
  })

  it('requests one endpoint per list in parallel and joins them', async () => {
    mockedApiFetch.mockImplementation(async (_module: string, path: string) => new Response(JSON.stringify({ items: [{ id: 1, name: path }] })))
    const catalogs = await resourcesApi.getCatalogs()
    expect(mockedApiFetch).toHaveBeenCalledTimes(11)
    expect(catalogs.workModes).toEqual([{ id: 1, name: '/catalogs/work-modes' }])
    expect(catalogs.terminationReasons).toEqual([{ id: 1, name: '/catalogs/termination-reasons' }])
    expect(catalogs.npdLeads).toEqual([{ id: 1, name: '/resources/npd-leads' }])
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/catalogs/statuses')
  })

  it('loads NPD leads from its dedicated endpoint', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      items: [{ id: 1, name: 'Noel Vega' }],
    })))

    await expect(resourcesApi.getNpdLeads()).resolves.toEqual([{ id: 1, name: 'Noel Vega' }])
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources/npd-leads')
  })

  it('caches each list and only retries the ones that failed', async () => {
    mockedApiFetch.mockImplementation(async (_module: string, path: string) => (path === '/catalogs/genders'
      ? new Response('{}', { status: 503 })
      : new Response(JSON.stringify({ items: [] }))))
    await expect(resourcesApi.getCatalogs()).rejects.toMatchObject({ status: 503 })
    mockedApiFetch.mockClear()
    mockedApiFetch.mockImplementation(async () => new Response(JSON.stringify({ items: [] })))
    await resourcesApi.getCatalogs()
    expect(mockedApiFetch).toHaveBeenCalledExactlyOnceWith('planner', '/catalogs/genders')
    await resourcesApi.getCatalogs()
    expect(mockedApiFetch).toHaveBeenCalledOnce()
  })

  it('puts the whole record with the version that was read (HU-02)', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({ id: 1045, version: 4 }), { status: 200 }))

    await expect(resourcesApi.updateResource(1045, { ...request, version: 3 })).resolves.toMatchObject({ version: 4 })
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources/1045', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ ...request, version: 3 }),
    }))
  })

  it.each([
    [{ version: 7, endDate: '2027-03-31' }, '{"version":7,"endDate":"2027-03-31"}'],
    [{ version: 7, indefinite: true }, '{"version":7,"indefinite":true}'],
  ] as const)('extends the assignment end date with %s', async (input, body) => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({ id: 1045, version: 8 })))

    await expect(resourcesApi.extendEndDate(1045, input)).resolves.toMatchObject({ version: 8 })
    expect(mockedApiFetch).toHaveBeenCalledWith(
      'planner',
      '/resources/1045/end-date-extension',
      expect.objectContaining({ method: 'POST', body }),
    )
  })

  it('posts the termination of a resource and reads the termination reasons', async () => {
    mockedApiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ id: 1045, version: 8 })))
    await expect(resourcesApi.terminateResource(1045, { version: 7, termination: { date: '2026-12-04', reasonId: 2 } }))
      .resolves.toMatchObject({ version: 8 })
    expect(mockedApiFetch).toHaveBeenCalledWith(
      'planner',
      '/resources/1045/termination',
      expect.objectContaining({ method: 'POST', body: '{"version":7,"termination":{"date":"2026-12-04","reasonId":2}}' }),
    )

    mockedApiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ items: [{ id: 2, name: 'Renuncia' }] })))
    await expect(resourcesApi.getTerminationReasons()).resolves.toEqual([{ id: 2, name: 'Renuncia' }])
    expect(mockedApiFetch).toHaveBeenLastCalledWith('planner', '/catalogs/termination-reasons')
  })

  it('propagates extension errors, including validation and concurrency details', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'CONCURRENT_MODIFICATION',
      detail: 'Otra persona guardó el recurso.',
      currentVersion: 8,
      updatedBy: 'maria',
      updatedFields: ['assignment.endDate'],
    }), { status: 409 }))

    await expect(resourcesApi.extendEndDate(1045, { version: 7, endDate: '2027-03-31' }))
      .rejects.toMatchObject({
        status: 409,
        code: 'CONCURRENT_MODIFICATION',
        currentVersion: 8,
        updatedBy: 'maria',
        updatedFields: ['assignment.endDate'],
      })
  })

  it('keeps who saved the record on a 409 CONCURRENT_MODIFICATION', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'CONCURRENT_MODIFICATION', detail: 'Otra persona guardó el registro.', currentVersion: 4, updatedBy: 'lbatista',
    }), { status: 409 }))

    await expect(resourcesApi.updateResource(1045, { ...request, version: 3 })).rejects.toMatchObject({
      status: 409, code: 'CONCURRENT_MODIFICATION', updatedBy: 'lbatista',
    })
  })

  it('loads the client roles of the roster filter', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({ items: [{ id: 7, name: 'QA Funcional' }] }), { status: 200 }))

    await expect(resourcesApi.getClientRoles()).resolves.toEqual([{ id: 7, name: 'QA Funcional' }])
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/catalogs/client-roles')
  })

  it('reads one resource', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({ id: 7 })))
    await expect(resourcesApi.getResource(7)).resolves.toEqual({ id: 7 })
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources/7', { signal: undefined })
  })

  it('returns null when the resource has no last change', async () => {
    mockedApiFetch.mockResolvedValue(new Response(null, { status: 204 }))

    await expect(resourcesApi.fetchLastChange(7)).resolves.toBeNull()
    expect(mockedApiFetch).toHaveBeenCalledWith('history', '/resources/7/last-change', { signal: undefined })
  })

  it.each([400, 404, 503, 401])('propagates last-change HTTP error %s', async (status) => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: status === 503 ? 'SESSION_CHECK_UNAVAILABLE' : status === 401 ? 'UNAUTHORIZED' : 'INVALID_REQUEST',
      detail: 'No se pudo completar la operación.',
    }), { status }))

    await expect(resourcesApi.fetchLastChange(7)).rejects.toMatchObject({ status })
  })
})

describe('resourcesApi NPD leads (SCRUM-242)', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset()
    clearCatalogsCache()
  })

  const lead = {
    employeeNumber: '1124', name: 'Noel Vega', email: null, positionId: 4, workModeId: 1, genderId: 1,
    hireDate: '2026-08-03', status: 'ACTIVO' as const,
  }
  const listResponse = () => new Response(JSON.stringify({ items: [{ id: 1, name: 'Noel Vega' }] }))

  it('registers the lead and reads the «Líder NPD» list again', async () => {
    mockedApiFetch.mockImplementation(async (_module: string, path: string) =>
      path === '/resources/npd-leads' ? listResponse() : new Response('{}'))
    await resourcesApi.getNpdLeads()
    mockedApiFetch.mockResolvedValueOnce(new Response(JSON.stringify({ id: 1124, npdLead: true }), { status: 201 }))

    await expect(resourcesApi.registerNpdLead(lead)).resolves.toMatchObject({ id: 1124, npdLead: true })
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources/npd-leads', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify(lead),
    }))
    await resourcesApi.getNpdLeads()
    expect(mockedApiFetch).toHaveBeenCalledTimes(3)
  })

  it('keeps the reason and the existing employee of a 409', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'NPD_LEAD_EMPLOYEE_EXISTS',
      detail: 'El N° 1124 ya es de Noel Vega.',
      reason: 'ALREADY_NPD_LEAD',
      existingResourceId: 1124,
      existingResourceName: 'Noel Vega',
    }), { status: 409 }))

    await expect(resourcesApi.registerNpdLead(lead)).rejects.toMatchObject({
      status: 409, code: 'NPD_LEAD_EMPLOYEE_EXISTS', reason: 'ALREADY_NPD_LEAD', existingResourceId: 1124,
    })
  })

  it('reads the «Líder NPD» list again only when the mark is sent', async () => {
    mockedApiFetch.mockImplementation(async (_module: string, path: string) =>
      path === '/resources/npd-leads' ? listResponse() : new Response(JSON.stringify({ id: 1045 })))
    await resourcesApi.getNpdLeads()

    await resourcesApi.updateResource(1045, { ...request, version: 3, npdLead: null })
    await resourcesApi.getNpdLeads()
    expect(mockedApiFetch).toHaveBeenCalledTimes(2)

    await resourcesApi.updateResource(1045, { ...request, version: 3, npdLead: false })
    await resourcesApi.getNpdLeads()
    expect(mockedApiFetch).toHaveBeenCalledTimes(4)
  })
})
