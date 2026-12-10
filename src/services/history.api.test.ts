import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiFetch } from './api'
import { buildAuditLogQuery, buildTimelineQuery, historyApi } from './history.api'
import { historyMock } from './mocks/history.mock'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))

const mockedApiFetch = vi.mocked(apiFetch)

describe('historyApi', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset()
  })

  it('builds the backend query for the filters and keeps page in 0-based format', () => {
    expect(buildAuditLogQuery({ actor: 'maria', field: 'status', from: '2026-11-01', to: '2026-11-30' }, 2))
      .toBe('page=1&size=25&actor=maria&field=status&from=2026-11-01&to=2026-11-30')
  })

  it('maps the backend page to the frontend page numbering', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      items: [{ id: 1, action: 'UPDATE', actor: 'maria.perez', occurredAt: '2026-11-10T15:04:05Z', fields: [{ field: 'name', label: 'Nombre', oldValue: 'Ana', newValue: 'Ana Torres' }] }],
      page: { number: 0, size: 25, totalElements: 1, totalPages: 1 },
      actors: ['maria.perez'],
      fields: [{ field: 'name', label: 'Nombre' }],
    })))

    await expect(historyApi.listAuditLog(7, { actor: 'maria.perez' }, 1)).resolves.toMatchObject({
      page: { number: 1, size: 25, totalElements: 1, totalPages: 1 },
      actors: ['maria.perez'],
      fields: [{ field: 'name', label: 'Nombre' }],
    })
    expect(mockedApiFetch).toHaveBeenCalledWith('history', '/resources/7/audit-log?page=0&size=25&actor=maria.perez')
  })

  it('propagates authorization errors for the audit log endpoint', async () => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: 'FORBIDDEN',
      detail: 'No tienes acceso',
    }), { status: 403 }))

    await expect(historyApi.listAuditLog(7)).rejects.toMatchObject({ status: 403 })
  })

  it('builds a timeline query with the selected type, inclusive dates and zero-based page', () => {
    expect(buildTimelineQuery({
      type: 'EVALUATION',
      from: '2026-01-01',
      to: '2026-11-30',
    }, 3)).toBe('type=EVALUATION&from=2026-01-01&to=2026-11-30&page=2&size=25')
  })

  it('requests timeline and summary endpoints and normalizes page numbering', async () => {
    mockedApiFetch
      .mockResolvedValueOnce(new Response(JSON.stringify({
        items: [],
        page: { number: 1, size: 25, totalElements: 0, totalPages: 1 },
        range: { from: '2026-01-01', to: '2026-11-30' },
        counts: { all: 0, evaluation: 0, recognition: 0, incident: 0, roleChange: 0 },
      })))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        probationEvaluation: { done: false, dueDate: '2027-01-03' },
        lastEvaluation: null,
        evaluations: { total: 0, probation: 0, additional: 0 },
        recognitions: { total: 0, lastDate: null },
        incidents: { total: 0, lastDate: null, lastSeverity: null },
        currentRole: { role: 'QA Funcional', level: 2, since: null, previousLevel: null, previousRole: null },
      })))

    await expect(historyApi.listTimeline(7, { type: 'INCIDENT', from: '2026-01-01' }, 2))
      .resolves.toMatchObject({ page: { number: 2, size: 25 } })
    await expect(historyApi.getTimelineSummary(7)).resolves.toMatchObject({
      evaluations: { total: 0 },
      currentRole: { role: 'QA Funcional' },
    })
    expect(mockedApiFetch).toHaveBeenNthCalledWith(
      1,
      'history',
      '/resources/7/timeline?type=INCIDENT&from=2026-01-01&page=1&size=25',
    )
    expect(mockedApiFetch).toHaveBeenNthCalledWith(2, 'history', '/resources/7/timeline/summary')
  })

  it.each([400, 401, 403, 404])('preserves timeline error details for HTTP %s', async (status) => {
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      code: status === 400 ? 'VALIDATION_FAILED' : 'REQUEST_FAILED',
      detail: status === 400 ? 'La fecha «Hasta» no puede ser anterior a «Desde».' : 'No se pudo consultar el historial.',
      errors: status === 400 ? [{ field: 'to', code: 'CONFLICTING_VALUES', message: 'La fecha «Hasta» no puede ser anterior a «Desde».' }] : undefined,
    }), { status }))

    await expect(historyApi.listTimeline(7)).rejects.toMatchObject({
      status,
      ...(status === 400 ? { errors: [{ field: 'to', code: 'CONFLICTING_VALUES' }] } : {}),
    })
  })

  it('paginates mock timeline entries and calculates counts without applying the type filter', async () => {
    const firstPage = await historyMock.listTimeline(7)
    const secondPage = await historyMock.listTimeline(7, {}, 2)
    const evaluations = await historyMock.listTimeline(7, { type: 'EVALUATION' })

    expect(firstPage.page).toMatchObject({ number: 1, size: 25, totalElements: 31, totalPages: 2 })
    expect(firstPage.counts.all).toBe(31)
    expect(secondPage.items).toHaveLength(6)
    expect(evaluations.items.every((entry) => entry.type === 'EVALUATION')).toBe(true)
    expect(evaluations.counts.all).toBe(31)
  })

  it('keeps mock audit history pagination, facets, and filters working', async () => {
    const allEntries = await historyMock.listAuditLog(8)
    const actorEntries = await historyMock.listAuditLog(8, { actor: 'maria.perez' })
    const fieldEntries = await historyMock.listAuditLog(8, {
      field: 'status',
      from: '2026-11-08',
      to: '2026-11-08',
    })
    const secondPage = await historyMock.listAuditLog(7, {}, 2)
    const empty = await historyMock.listAuditLog(999, {}, 3)

    expect(allEntries.items).toHaveLength(6)
    expect(allEntries.actors).toEqual(['maria.perez', 'cristian.ruiz', 'laura.gomez'])
    expect(allEntries.fields.map(({ field }) => field)).toContain('status')
    expect(actorEntries.items).toHaveLength(3)
    expect(fieldEntries.items.map(({ id }) => id)).toEqual([3])
    expect(secondPage).toMatchObject({
      items: expect.any(Array),
      page: { number: 2, size: 25, totalElements: 31, totalPages: 2 },
    })
    expect(secondPage.items).toHaveLength(6)
    expect(empty).toMatchObject({ items: [], page: { number: 1, totalElements: 0 } })
  })

  it('applies inclusive date ranges to mock entries and returns an empty summary for a collaborator without history', async () => {
    const filtered = await historyMock.listTimeline(8, {
      type: 'RECOGNITION',
      from: '2026-03-02',
      to: '2026-06-20',
    })
    const empty = await historyMock.listTimeline(999)
    const summary = await historyMock.getTimelineSummary(999)

    expect(filtered.items.map((entry) => entry.title)).toEqual(['Reconocimiento de Caja de Ahorros'])
    expect(filtered.range).toEqual({ from: '2026-03-02', to: '2026-06-20' })
    expect(filtered.counts).toMatchObject({ all: 2, recognition: 1, roleChange: 1 })
    expect(empty).toMatchObject({
      items: [],
      page: { totalElements: 0 },
      counts: { all: 0, evaluation: 0, recognition: 0, incident: 0, roleChange: 0 },
    })
    expect(summary).toMatchObject({
      probationEvaluation: { done: false },
      lastEvaluation: null,
      evaluations: { total: 0 },
      recognitions: { total: 0 },
      incidents: { total: 0 },
    })
  })

  it('sends POST /resources/:id/evaluations with the evaluation payload', async () => {
    const payload = {
      kind: 'PROBATION' as const,
      talentReviewId: 3,
      rating: 5,
      feedbackSource: 'Líder NPD',
      description: 'Excelente desempeño',
    }
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      id: 101,
      type: 'EVALUATION',
      date: '2026-12-08',
      title: null,
      description: 'Excelente desempeño',
      loggedBy: 'Admin',
      loggedAt: '2026-12-08T12:00:00Z',
      evaluation: {
        kind: 'PROBATION',
        talentReview: { id: 3, name: 'Supera expectativas' },
        rating: 5,
        feedbackSource: 'Líder NPD',
      },
      incident: null,
      roleChange: null,
    }), { status: 201 }))

    await expect(historyApi.createEvaluation('1045', payload)).resolves.toMatchObject({
      id: 101,
      type: 'EVALUATION',
    })
    expect(mockedApiFetch).toHaveBeenCalledWith(
      'history',
      '/resources/1045/evaluations',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  })

  it('sends POST /resources/:id/incidents with the incident payload', async () => {
    const payload = {
      title: 'Ausencia sin aviso en jornada con el cliente',
      type: 'ATTENDANCE' as const,
      severity: 'MEDIUM' as const,
      description: 'Se acordó avisar al líder y al contacto del cliente ante cualquier ausencia.',
    }
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      id: 102,
      type: 'INCIDENT',
      date: '2026-12-08',
      title: payload.title,
      description: payload.description,
      loggedBy: 'Admin',
      loggedAt: '2026-12-08T12:00:00Z',
      evaluation: null,
      incident: {
        type: 'ATTENDANCE',
        severity: 'MEDIUM',
      },
      roleChange: null,
    }), { status: 201 }))

    await expect(historyApi.createIncident('1045', payload)).resolves.toMatchObject({
      id: 102,
      type: 'INCIDENT',
      incident: { type: 'ATTENDANCE', severity: 'MEDIUM' },
    })
    expect(mockedApiFetch).toHaveBeenCalledWith(
      'history',
      '/resources/1045/incidents',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  })

  it('sends POST /resources/:id/recognitions with the recognition payload', async () => {
    const payload = {
      title: 'Liderazgo en liberación crítica',
      description: 'Coordinó el pase a producción con cero incidencias.',
    }
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify({
      id: 103,
      type: 'RECOGNITION',
      date: '2026-12-09',
      title: payload.title,
      description: payload.description,
      loggedBy: 'Admin',
      loggedAt: '2026-12-09T12:00:00Z',
      evaluation: null,
      incident: null,
      roleChange: null,
    }), { status: 201 }))

    await expect(historyApi.createRecognition('1045', payload)).resolves.toMatchObject({
      id: 103,
      type: 'RECOGNITION',
      title: payload.title,
    })
    expect(mockedApiFetch).toHaveBeenCalledWith(
      'history',
      '/resources/1045/recognitions',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  })
})