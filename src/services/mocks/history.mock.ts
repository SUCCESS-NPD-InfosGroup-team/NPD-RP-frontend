import type {
  AuditLogEntry,
  AuditLogFilters,
  AuditLogPage,
  LogEvaluationRequest,
  TimelineCounts,
  TimelineEntry,
  TimelineFilters,
  TimelinePage,
  TimelineSummary,
} from '../history.types'

const timelineEntries: TimelineEntry[] = [
  {
    id: 41,
    type: 'EVALUATION',
    date: '2026-08-14',
    title: null,
    description: 'El cliente destaca la cobertura de pruebas de regresión en el módulo de préstamos.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2026-08-14T15:02:11Z',
    evaluation: {
      kind: 'ADDITIONAL',
      talentReview: { id: 2, name: 'Cumple expectativas' },
      rating: 4,
      feedbackSource: 'Gerencia de QA · Caja de Ahorros',
    },
    incident: null,
    roleChange: null,
  },
  {
    id: 40,
    type: 'RECOGNITION',
    date: '2026-06-20',
    title: 'Reconocimiento de Caja de Ahorros',
    description:
      'La gerencia de QA del cliente reconoció su trabajo en la salida a producción de banca en línea, sin incidencias críticas.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2026-06-21T11:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: null,
  },
  {
    id: 39,
    type: 'ROLE_CHANGE',
    date: '2026-03-02',
    title: null,
    description: null,
    loggedBy: 'María Pérez',
    loggedAt: '2026-03-02T15:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: {
      initial: false,
      previousRole: 'QA Funcional',
      newRole: 'QA Funcional',
      previousLevel: 2,
      newLevel: 3,
      client: 'Caja de Ahorros',
      project: 'Caja de Ahorros',
    },
  },
  {
    id: 38,
    type: 'INCIDENT',
    date: '2026-02-10',
    title: 'Ausencia sin aviso en jornada con el cliente',
    description: 'Se acordó con el colaborador avisar al líder y al contacto del cliente ante cualquier ausencia.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2026-02-11T09:30:00Z',
    evaluation: null,
    incident: { type: 'Asistencia', severity: 'MEDIUM' },
    roleChange: null,
  },
  {
    id: 37,
    type: 'EVALUATION',
    date: '2025-11-14',
    title: null,
    description: 'Lideró el plan de pruebas de la migración de tarjetas.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2025-11-14T14:00:00Z',
    evaluation: {
      kind: 'ADDITIONAL',
      talentReview: { id: 3, name: 'Supera expectativas' },
      rating: 5,
      feedbackSource: 'Gerencia de QA · Caja de Ahorros',
    },
    incident: null,
    roleChange: null,
  },
  {
    id: 36,
    type: 'RECOGNITION',
    date: '2025-09-05',
    title: 'Reconocimiento interno NPD',
    description: 'Reconocido por apoyar la inducción de dos QA nuevos del equipo.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2025-09-05T12:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: null,
  },
  {
    id: 35,
    type: 'EVALUATION',
    date: '2025-01-28',
    title: null,
    description: 'Supera el periodo de prueba. Buen dominio funcional; mejorar la documentación de casos de prueba.',
    loggedBy: 'Ricardo Him',
    loggedAt: '2025-01-28T15:00:00Z',
    evaluation: {
      kind: 'PROBATION',
      talentReview: { id: 2, name: 'Cumple expectativas' },
      rating: 3,
      feedbackSource: 'Gerencia de QA · Caja de Ahorros',
    },
    incident: null,
    roleChange: null,
  },
  {
    id: 34,
    type: 'ROLE_CHANGE',
    date: '2024-11-04',
    title: null,
    description: null,
    loggedBy: 'system',
    loggedAt: '2024-11-04T00:00:00Z',
    evaluation: null,
    incident: null,
    roleChange: {
      initial: true,
      previousRole: null,
      newRole: 'QA Funcional',
      previousLevel: null,
      newLevel: 2,
      client: 'Caja de Ahorros',
      project: 'Caja de Ahorros',
    },
  },
]

const DEFAULT_TALENT_REVIEWS = [
  { id: 1, name: 'No cumple expectativas' },
  { id: 2, name: 'Cumple expectativas' },
  { id: 3, name: 'Supera expectativas' },
]

const customEntriesByResource = new Map<string, TimelineEntry[]>()

function timelineEntriesFor(resourceId: number | string): TimelineEntry[] {
  const custom = customEntriesByResource.get(String(resourceId)) ?? []
  if (resourceId === 999 || resourceId === '999') return custom
  if (resourceId !== 7 && resourceId !== '7') {
    return [...custom, ...timelineEntries]
  }

  const generated = Array.from({ length: 31 }, (_, index) => {
    const entry = timelineEntries[index % timelineEntries.length]
    const date = new Date(Date.UTC(2026, 11, 1 - index)).toISOString().slice(0, 10)
    return {
      ...entry,
      id: 100 - index,
      date,
      loggedAt: `${date}T12:00:00Z`,
    }
  })

  return [...custom, ...generated].sort(
    (left, right) => right.date.localeCompare(left.date) || right.id - left.id,
  )
}

function countsFor(entries: TimelineEntry[]): TimelineCounts {
  const counts: TimelineCounts = { all: entries.length, evaluation: 0, recognition: 0, incident: 0, roleChange: 0 }
  for (const entry of entries) {
    if (entry.type === 'EVALUATION') counts.evaluation += 1
    if (entry.type === 'RECOGNITION') counts.recognition += 1
    if (entry.type === 'INCIDENT') counts.incident += 1
    if (entry.type === 'ROLE_CHANGE') counts.roleChange += 1
  }
  return counts
}

function inRange(date: string, from?: string, to?: string): boolean {
  return (!from || date >= from) && (!to || date <= to)
}

function makeTimelineSummary(resourceId: number | string): TimelineSummary {
  if (resourceId === 999 || resourceId === '999') {
    return {
      probationEvaluation: { done: false, dueDate: '2027-01-03' },
      lastEvaluation: null,
      evaluations: { total: 0, probation: 0, additional: 0 },
      recognitions: { total: 0, lastDate: null },
      incidents: { total: 0, lastDate: null, lastSeverity: null },
      currentRole: { role: 'QA Funcional', level: 2, since: null, previousLevel: null, previousRole: null },
    }
  }

  return {
    probationEvaluation: {
      done: true,
      dueDate: '2025-02-02',
      date: '2025-01-28',
      talentReview: { id: 2, name: 'Cumple expectativas' },
    },
    lastEvaluation: {
      date: '2026-08-14',
      kind: 'ADDITIONAL',
      talentReview: { id: 2, name: 'Cumple expectativas' },
      rating: 4,
    },
    evaluations: { total: 3, probation: 1, additional: 2 },
    recognitions: { total: 2, lastDate: '2026-06-20' },
    incidents: { total: 1, lastDate: '2026-02-10', lastSeverity: 'MEDIUM' },
    currentRole: {
      role: 'QA Funcional',
      level: 3,
      since: '2026-03-02',
      previousLevel: 2,
      previousRole: 'QA Funcional',
    },
  }
}

const baseEntries: AuditLogEntry[] = [
  {
    id: 1,
    action: 'CREATE',
    actor: 'maria.perez',
    occurredAt: '2026-11-10T15:04:05Z',
    fields: [
      { field: 'name', label: 'Nombre', oldValue: null, newValue: 'Ana Torres' },
      { field: 'email', label: 'Correo', oldValue: null, newValue: 'ana@npd.com' },
      { field: 'position', label: 'Posición', oldValue: null, newValue: 'Analista' },
    ],
  },
  {
    id: 2,
    action: 'UPDATE',
    actor: 'maria.perez',
    occurredAt: '2026-11-10T15:04:05Z',
    fields: [{ field: 'assignment.endDate', label: 'Fecha final', oldValue: '2026-09-30', newValue: '2026-10-31' }],
  },
  {
    id: 3,
    action: 'UPDATE',
    actor: 'cristian.ruiz',
    occurredAt: '2026-11-08T12:00:00Z',
    fields: [{ field: 'status', label: 'Estado', oldValue: 'ACTIVO', newValue: 'LICENCIA' }],
  },
  {
    id: 4,
    action: 'UPDATE',
    actor: 'laura.gomez',
    occurredAt: '2026-11-01T09:30:00Z',
    fields: [{ field: 'level', label: 'Nivel', oldValue: '3', newValue: '4' }],
  },
  {
    id: 5,
    action: 'UPDATE',
    actor: 'maria.perez',
    occurredAt: '2026-10-29T10:00:00Z',
    fields: [{ field: 'projectId', label: 'Proyecto', oldValue: 'Cliente A', newValue: 'Cliente B' }],
  },
  {
    id: 6,
    action: 'UPDATE',
    actor: 'cristian.ruiz',
    occurredAt: '2026-10-20T17:10:00Z',
    fields: [{ field: 'assignment.clientRole', label: 'Rol de cliente', oldValue: 'Senior', newValue: 'Principal' }],
  },
]

const makeEntries = (resourceId: number | string): AuditLogEntry[] => {
  if (resourceId === 999 || resourceId === '999') return []
  const stable = [...baseEntries]
  if (resourceId === 7 || resourceId === '7') {
    return Array.from({ length: 31 }, (_, index) => {
      const source = stable[index % stable.length]
      return {
        ...source,
        id: 1000 + index,
        actor: [...new Set(['maria.perez', 'cristian.ruiz', 'laura.gomez'])][index % 3],
        occurredAt: `2026-11-${String((index % 28) + 1).padStart(2, '0')}T${String(8 + (index % 12)).padStart(2, '0')}:00:00Z`,
      }
    })
  }
  return stable
}

function matchesFilters(entry: AuditLogEntry, filters: AuditLogFilters): boolean {
  if (filters.actor && entry.actor !== filters.actor) return false
  if (filters.field) {
    if (!entry.fields.some((field) => field.field === filters.field)) return false
  }
  if (filters.from) {
    const entryDate = new Date(entry.occurredAt).getTime()
    if (entryDate < new Date(`${filters.from}T00:00:00Z`).getTime()) return false
  }
  if (filters.to) {
    const entryDate = new Date(entry.occurredAt).getTime()
    if (entryDate > new Date(`${filters.to}T23:59:59Z`).getTime()) return false
  }
  return true
}

export const historyMock = {
  async listAuditLog(resourceId: number | string, filters: AuditLogFilters = {}, page = 1): Promise<AuditLogPage> {
    const entries = makeEntries(resourceId).filter((entry) => matchesFilters(entry, filters))
    const pageSize = 25
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize))
    const safePage = Math.min(Math.max(page, 1), totalPages)
    const start = (safePage - 1) * pageSize
    const items = entries.slice(start, start + pageSize)

    const actors = Array.from(new Set(entries.map((entry) => entry.actor)))
    const fieldMap = new Map<string, { field: string; label: string }>()
    for (const entry of entries) {
      for (const field of entry.fields) {
        if (!fieldMap.has(field.field)) fieldMap.set(field.field, { field: field.field, label: field.label })
      }
    }
    const fields = Array.from(fieldMap.values()).sort((left, right) => left.label.localeCompare(right.label))

    return {
      items,
      page: {
        number: safePage,
        size: pageSize,
        totalElements: entries.length,
        totalPages,
      },
      actors,
      fields,
    }
  },
  async listTimeline(resourceId: number | string, filters: TimelineFilters = {}, page = 1): Promise<TimelinePage> {
    const allEntries = timelineEntriesFor(resourceId)
    const rangeEntries = allEntries.filter((entry) => inRange(entry.date, filters.from, filters.to))
    const filteredEntries = filters.type
      ? rangeEntries.filter((entry) => entry.type === filters.type)
      : rangeEntries
    const pageSize = 25
    const totalPages = Math.max(1, Math.ceil(filteredEntries.length / pageSize))
    const safePage = Math.min(Math.max(page, 1), totalPages)
    const start = (safePage - 1) * pageSize
    const from = filters.from ?? '2024-11-04'
    const to = filters.to ?? new Date().toISOString().slice(0, 10)

    return {
      items: filteredEntries.slice(start, start + pageSize),
      page: { number: safePage, size: pageSize, totalElements: filteredEntries.length, totalPages },
      range: { from, to },
      counts: countsFor(rangeEntries),
    }
  },
  async getTimelineSummary(resourceId: number | string): Promise<TimelineSummary> {
    return makeTimelineSummary(resourceId)
  },
  async createEvaluation(resourceId: number | string, payload: LogEvaluationRequest): Promise<TimelineEntry> {
    const key = String(resourceId)
    const talentReview =
      DEFAULT_TALENT_REVIEWS.find((item) => item.id === payload.talentReviewId) ?? {
        id: payload.talentReviewId,
        name: 'Cumple expectativas',
      }
    const nowIso = new Date().toISOString()
    const today = nowIso.slice(0, 10)
    const entry: TimelineEntry = {
      id: Date.now(),
      type: 'EVALUATION',
      date: today,
      title: null,
      description: payload.description?.trim() ? payload.description.trim() : null,
      loggedBy: 'Administrador de Operaciones',
      loggedAt: nowIso,
      evaluation: {
        kind: payload.kind,
        talentReview,
        rating: payload.rating,
        feedbackSource: payload.feedbackSource?.trim() ? payload.feedbackSource.trim() : null,
      },
      incident: null,
      roleChange: null,
    }
    const existing = customEntriesByResource.get(key) ?? []
    customEntriesByResource.set(key, [entry, ...existing])
    return entry
  },
}