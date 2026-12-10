import { apiFetch } from './api'
import { read } from './projects.api'
import type { ApiError } from './projects.types'
import { ApiRequestError } from './projects.types'
import type {
  AuditLogFilters,
  AuditLogPage,
  LogEvaluationRequest,
  LogIncidentRequest,
  LogRecognitionRequest,
  TimelineApiResponse,
  TimelineEntry,
  TimelineFilters,
  TimelinePage,
  TimelineSummary,
} from './history.types'


export const TIMELINE_PAGE_SIZE = 25

interface ApiAuditLogEntry {
  id: number
  action: 'CREATE' | 'UPDATE'
  actor: string
  occurredAt: string
  fields: Array<{ field: string; label: string; oldValue: string | null; newValue: string | null }>
}

interface ApiAuditLogResponse {
  items: ApiAuditLogEntry[]
  page: { number: number; size: number; totalElements: number; totalPages: number }
  actors: string[]
  fields: Array<{ field: string; label: string }>
}

export function buildAuditLogQuery(filters: AuditLogFilters = {}, page = 1): string {
  const params = new URLSearchParams({
    page: String(Math.max(page - 1, 0)),
    size: '25',
  })

  if (filters.actor?.trim()) params.set('actor', filters.actor.trim())
  if (filters.field?.trim()) params.set('field', filters.field.trim())
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)

  return params.toString()
}

export function buildTimelineQuery(filters: TimelineFilters = {}, page = 1): string {
  const params = new URLSearchParams()
  if (filters.type) params.set('type', filters.type)
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  params.set('page', String(Math.max(page - 1, 0)))
  params.set('size', String(TIMELINE_PAGE_SIZE))
  return params.toString()
}

export const historyApi = {
  async listAuditLog(resourceId: number | string, filters: AuditLogFilters = {}, page = 1): Promise<AuditLogPage> {
    const response = await read<ApiAuditLogResponse>(await apiFetch('history', `/resources/${encodeURIComponent(String(resourceId))}/audit-log?${buildAuditLogQuery(filters, page)}`))
    return {
      items: response.items,
      page: {
        number: response.page.number + 1,
        size: response.page.size,
        totalElements: response.page.totalElements,
        totalPages: response.page.totalPages,
      },
      actors: response.actors,
      fields: response.fields,
    }
  },
  async listTimeline(resourceId: number | string, filters: TimelineFilters = {}, page = 1): Promise<TimelinePage> {
    const response = await read<TimelineApiResponse>(
      await apiFetch(
        'history',
        `/resources/${encodeURIComponent(String(resourceId))}/timeline?${buildTimelineQuery(filters, page)}`,
      ),
    )
    return {
      ...response,
      page: {
        ...response.page,
        number: response.page.number + 1,
      },
    }
  },
  async getTimelineSummary(resourceId: number | string): Promise<TimelineSummary> {
    return read<TimelineSummary>(
      await apiFetch('history', `/resources/${encodeURIComponent(String(resourceId))}/timeline/summary`),
    )
  },

  // Importa LogEvaluationRequest y TimelineEntry desde './history.types'
  async createEvaluation(resourceId: number | string, payload: LogEvaluationRequest): Promise<TimelineEntry> {
    return read<TimelineEntry>(
      await apiFetch('history', `/resources/${encodeURIComponent(String(resourceId))}/evaluations`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  },
  
  async createIncident(resourceId: number | string, payload: LogIncidentRequest): Promise<TimelineEntry> {
    return read<TimelineEntry>(
      await apiFetch('history', `/resources/${encodeURIComponent(String(resourceId))}/incidents`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  },

  async createRecognition(
    resourceId: number | string,
    payload: LogRecognitionRequest,
  ): Promise<TimelineEntry> {
    return read<TimelineEntry>(
      await apiFetch('history', `/resources/${encodeURIComponent(String(resourceId))}/recognitions`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    )
  },
}

export async function readAuditLogError(response: Response): Promise<never> {
  const body = await response.json().catch(() => ({})) as Partial<ApiError>
  throw new ApiRequestError({
    status: response.status,
    code: body.code ?? 'API_ERROR',
    detail: body.detail ?? 'No se pudo completar la operación.',
    title: body.title,
    errors: body.errors,
    field: body.field,
  })
}

export type HistoryApi = typeof historyApi
