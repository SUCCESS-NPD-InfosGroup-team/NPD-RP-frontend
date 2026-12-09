import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { dashboardApi } from './dashboard.api'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))

const mockedApiFetch = vi.mocked(apiFetch)

describe('dashboardApi', () => {
  beforeEach(() => mockedApiFetch.mockReset())

  it('maps numeric client ids to strings and requests the unfiltered summary', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      indicators: {
        activeResources: 161,
        clients: 1,
        activeProjects: 30,
        internalClients: ['NPD-ADMINISTRACION'],
        dueIn30Days: 5,
        withoutClientRole: 46,
        withoutClientRolePercent: 29,
      },
      clients: [{ id: 4, name: 'BLADEX', internal: false, resources: 24 }],
      statuses: [{ code: 'ACTIVO', label: 'Activo', resources: 160 }],
      situations: [{ code: 'ASIGNADO', label: 'Asignado', resources: 151 }],
      roles: [{ id: 3, name: 'QA Funcional', resources: 72 }],
    })))

    await expect(dashboardApi.getSummary()).resolves.toEqual({
      indicators: {
        activeResources: 161,
        clients: 1,
        activeProjects: 30,
        internalClients: ['NPD-ADMINISTRACION'],
        dueIn30Days: 5,
        withoutClientRole: 46,
        withoutClientRolePercent: 29,
      },
      clients: [{ id: '4', name: 'BLADEX', internal: false, resources: 24 }],
      statuses: [{ code: 'ACTIVO', label: 'Activo', resources: 160 }],
      situations: [{ code: 'ASIGNADO', label: 'Asignado', resources: 151 }],
      roles: [{ id: '3', name: 'QA Funcional', resources: 72 }],
    })
    expect(mockedApiFetch).toHaveBeenCalledWith('insights', '/dashboard/summary')
  })

  it('defaults missing composition lists to empty arrays', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      indicators: {
        activeResources: 0,
        clients: 0,
        activeProjects: 0,
        internalClients: [],
        dueIn30Days: 0,
        withoutClientRole: 0,
        withoutClientRolePercent: 0,
      },
      clients: [],
    })))

    await expect(dashboardApi.getSummary()).resolves.toMatchObject({
      statuses: [],
      situations: [],
      roles: [],
    })
  })

  it('surfaces a 403 ProblemDetail through the shared response reader', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      type: 'about:blank',
      title: 'Forbidden',
      status: 403,
      detail: 'FORBIDDEN',
    }), {
      status: 403,
      headers: { 'Content-Type': 'application/problem+json' },
    }))

    await expect(dashboardApi.getSummary()).rejects.toMatchObject({
      status: 403,
      detail: 'FORBIDDEN',
    })
  })

  it('surfaces a 500 ProblemDetail through the shared response reader', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      detail: 'The dashboard could not be loaded.',
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/problem+json' },
    }))

    await expect(dashboardApi.getSummary()).rejects.toMatchObject({
      status: 500,
      detail: 'The dashboard could not be loaded.',
    })
  })
})
