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
      genders: [{ code: 'F', label: 'Femenino', resources: 70 }],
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
      genders: [{ code: 'F', label: 'Femenino', resources: 70 }],
      // An older backend without SCRUM-260 sends no upcomingEnds: the panel stays empty
      upcomingEnds: [],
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
      genders: [],
    })
  })

  it('maps the upcoming ends like the rows of Arribos próximos (SCRUM-260)', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      indicators: {
        activeResources: 10,
        clients: 2,
        activeProjects: 3,
        internalClients: [],
        dueIn30Days: 2,
        withoutClientRole: 0,
        withoutClientRolePercent: 0,
      },
      clients: [],
      upcomingEnds: [
        {
          id: 'PROBATION_END-41',
          type: 'PROBATION_END',
          date: '2026-10-18',
          daysRemaining: 11,
          resource: { id: 41, employeeNumber: '1088', name: 'Iván Castrellón', clientRole: 'QA Funcional' },
          resourceCount: 1,
          client: { id: 7, name: 'TIGO' },
          project: { id: 15, name: 'Tigo' },
          leader: { id: 3, name: 'Abdiel Pinzón' },
          notice: { status: 'NONE', audience: null, stage: null, date: null },
        },
        {
          id: 'CONTRACT_END-22',
          type: 'CONTRACT_END',
          date: '2026-10-31',
          daysRemaining: 24,
          resource: null,
          resourceCount: 2,
          client: { id: 2, name: 'BANESCO' },
          project: { id: 22, name: 'Programa de automatización (DEYEL)' },
          leader: null,
          notice: { status: 'NONE', audience: null, stage: null, date: null },
        },
      ],
    })))

    const summary = await dashboardApi.getSummary()

    expect(summary.upcomingEnds).toEqual([
      expect.objectContaining({
        id: 'PROBATION_END-41',
        type: 'PROBATION_END',
        daysRemaining: 11,
        resource: { id: '41', employeeNumber: '1088', name: 'Iván Castrellón', clientRole: 'QA Funcional' },
        client: 'TIGO',
        project: 'Tigo',
        leader: 'Abdiel Pinzón',
      }),
      expect.objectContaining({
        id: 'CONTRACT_END-22',
        type: 'CONTRACT_END',
        resource: null,
        resourceCount: 2,
        client: 'BANESCO',
        project: 'Programa de automatización (DEYEL)',
        leader: null,
      }),
    ])
    expect(summary.indicators.dueIn30Days).toBe(summary.upcomingEnds.length)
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
