import type { Page, Request, Route } from '@playwright/test'

/**
 * Backend simulado para las E2E: mismos endpoints, formas de respuesta y reglas que el backend real
 * (filtros combinados, búsqueda sin acentos, «Activo» = ACTIVO + LICENCIA, size máximo 100, version
 * para la edición concurrente). Así una E2E en verde también prueba el contrato.
 */

type Named = { id: number; name: string }
type StatusCode = 'ACTIVO' | 'LICENCIA' | 'BAJA'
type SituationCode = 'ASIGNADO' | 'PENDIENTE_CONFIRMACION' | 'SIN_PROYECTO'

export interface FakeResource {
  id: number
  employeeNumber: string
  name: string
  email: string | null
  level: number | null
  status: StatusCode
  clientRoleId: number | null
  leaderId: number | null
  projectId: number | null
  hireDate: string
  assignmentEnd: string | null
  indefinite: boolean
  positionId: number
  workModeId: number | null
  genderId: number
  fieldsToFix: string[]
  version: number
  npdLead?: boolean
}

export const CLIENTS: (Named & { active: boolean })[] = [
  { id: 1, name: 'BANESCO', active: true },
  { id: 2, name: 'COPA', active: true },
  { id: 3, name: 'Cliente importado', active: false },
]
export const PROJECTS: (Named & { clientId: number; active: boolean; contractEndDate: string | null; start: string })[] = [
  { id: 11, name: 'DEYEL', clientId: 1, active: true, contractEndDate: '2027-03-31', start: '2026-01-15' },
  { id: 12, name: 'Banca Móvil', clientId: 1, active: true, contractEndDate: '2026-12-31', start: '2026-02-01' },
  { id: 21, name: 'Check-in Web', clientId: 2, active: true, contractEndDate: '2027-06-30', start: '2026-03-01' },
  { id: 31, name: 'No especificado', clientId: 3, active: false, contractEndDate: null, start: '2025-01-01' },
]
export const LEADERS: Named[] = [{ id: 755, name: 'Lorena Batista' }, { id: 756, name: 'Noel Vega' }]
export const CLIENT_ROLES: Named[] = [{ id: 7, name: 'QA Funcional' }, { id: 8, name: 'QA Automatizador' }]
const STATUS_LABEL: Record<StatusCode, string> = { ACTIVO: 'Activo', LICENCIA: 'Licencia', BAJA: 'Baja' }
const SITUATION_LABEL: Record<SituationCode, string> = {
  ASIGNADO: 'Asignado', PENDIENTE_CONFIRMACION: 'Pendiente de confirmación', SIN_PROYECTO: 'Sin proyecto',
}
const CATALOGS: Record<string, unknown[]> = {
  'job-titles': [{ id: 1, name: 'Analista De Pruebas De Calidad De Software' }],
  positions: [{ id: 4, name: 'Analista de Pruebas de Calidad Sr.' }, { id: 5, name: 'Analista de Pruebas de Calidad Jr.' }],
  'business-units': [{ id: 2, name: 'IFP' }, { id: 3, name: 'Testing' }],
  'work-modes': [{ id: 1, name: 'Presencial - L/S' }, { id: 2, name: 'Remoto' }, { id: 3, name: 'Híbrido' }],
  genders: [{ id: 1, name: 'Femenino' }, { id: 2, name: 'Masculino' }],
  'talent-reviews': [{ id: 1, name: 'Alto desempeño' }],
  'client-roles': CLIENT_ROLES,
  equipment: [{ id: 1, name: 'Cliente' }, { id: 2, name: 'Laptop Infosgroup' }],
  'termination-reasons': [{ id: 1, name: 'Renuncia' }, { id: 2, name: 'Fin de contrato' }],
  statuses: Object.entries(STATUS_LABEL).map(([code, label]) => ({ code, label })),
}

/** Meses del reporte mensual como los envía GET /reports/monthly (SCRUM-265), del más reciente al más antiguo */
const MONTHLY_REPORTS: { period: string; status: string; generatedAt: string | null; nextAttemptAt: string | null; firstReport: boolean; total: number | null; hires: number | null; departures: number | null }[] = [
  { period: '2026-11', status: 'GENERATED', generatedAt: '2026-12-01T06:00:00-05:00', nextAttemptAt: null, firstReport: false, total: 51, hires: 3, departures: 2 },
  { period: '2026-10', status: 'FAILED', generatedAt: null, nextAttemptAt: '2026-12-12T10:00:00-05:00', firstReport: false, total: null, hires: null, departures: null },
  { period: '2026-09', status: 'GENERATED', generatedAt: '2026-10-01T06:00:00-05:00', nextAttemptAt: null, firstReport: false, total: 50, hires: 0, departures: 0 },
  { period: '2026-08', status: 'GENERATED', generatedAt: '2026-09-01T06:00:00-05:00', nextAttemptAt: null, firstReport: true, total: 50, hires: 0, departures: 1 },
]

/** Serie de 12 meses del gráfico; `null` = mes sin reporte */
const MONTHLY_SERIES = ([
  ['2025-12', null, null], ['2026-01', null, null], ['2026-02', null, null], ['2026-03', null, null],
  ['2026-04', null, null], ['2026-05', null, null], ['2026-06', null, null], ['2026-07', null, null],
  ['2026-08', 0, 1], ['2026-09', 0, 0], ['2026-10', null, null], ['2026-11', 3, 2],
] as const).map(([period, hires, departures]) => ({ period, hires, departures }))

function monthlyMovement(date: string, type: 'HIRE' | 'DEPARTURE', code: string, label: string, id: number, name: string) {
  return { date, type, reason: { code, label }, employee: { id, employeeNumber: String(id), name }, client: 'BANESCO', project: 'Programa de automatización (DEYEL)', npdLead: 'Lorena Batista' }
}

/** Altas y bajas de cada mes generado, por fecha */
const MONTHLY_MOVEMENTS: Record<string, unknown[]> = {
  '2026-11': [
    monthlyMovement('2026-11-04', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1324, 'Laura Arango Morales'),
    monthlyMovement('2026-11-10', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1325, 'Carlos Mendoza Ruiz'),
    monthlyMovement('2026-11-18', 'DEPARTURE', 'REMOVED_FROM_PROJECT', 'Quitado del proyecto', 1138, 'Daniela Lozano Peña'),
    monthlyMovement('2026-11-21', 'HIRE', 'NEW_IN_REPORT', 'Nuevo en el reporte', 1326, 'Sofía Castillo Vega'),
    monthlyMovement('2026-11-25', 'DEPARTURE', 'TERMINATED', 'Estado Baja · Renuncia voluntaria', 1095, 'Jorge Herrera Díaz'),
  ],
  '2026-08': [
    monthlyMovement('2026-08-22', 'DEPARTURE', 'PROJECT_DEACTIVATED', 'Proyecto desactivado', 1044, 'Andrés Salgado Mora'),
  ],
}

function pageOf(items: unknown[], params: URLSearchParams, defaultSize: number) {
  const number = Number(params.get('page') ?? 0)
  const size = Number(params.get('size') ?? defaultSize)
  return {
    items: items.slice(number * size, (number + 1) * size),
    page: { number, size, totalElements: items.length, totalPages: Math.max(1, Math.ceil(items.length / size)) },
  }
}

const FIRST = ['Ana', 'Luis', 'María', 'Jorge', 'Sofía', 'Andrés', 'Valentina', 'Camilo', 'Daniela', 'Mateo']
const LAST = ['Torres', 'Zúñiga', 'Peña', 'Rodríguez', 'Gómez', 'Muñoz', 'Rojas', 'Díaz']

/**
 * 140 personas: 130 Activo/Licencia (para que exportar necesite 2 páginas de 100) y 10 de Baja.
 * Mezcla de proyectos, sin proyecto, «No especificado», asignaciones vencidas e indefinidas.
 */
function statusFor(n: number): StatusCode {
  if (n > 130) return 'BAJA'
  return n % 17 === 0 ? 'LICENCIA' : 'ACTIVO'
}

/** Sin proyecto no hay fin; cada 5.ª es indefinida; cada 9.ª ya venció (Pendiente de confirmación) */
function assignmentEndFor(n: number, projectId: number | null): string | null {
  if (!projectId || n % 5 === 0) return null
  return n % 9 === 0 ? '2026-10-31' : '2027-02-28'
}

/**
 * 140 personas: 130 Activo/Licencia (para que exportar necesite 2 páginas de 100) y 10 de Baja.
 * Mezcla de proyectos, sin proyecto, «No especificado», asignaciones vencidas e indefinidas.
 */
export function buildResources(total = 140): FakeResource[] {
  const projectCycle = [11, 12, 21, null, 11, 21, 12, 31] as const
  return Array.from({ length: total }, (_, index) => {
    const n = index + 1
    const status = statusFor(n)
    const projectId = status === 'BAJA' ? null : projectCycle[index % projectCycle.length]
    return {
      id: 1000 + n,
      employeeNumber: String(2000 + n),
      name: n === 1 ? 'Ana Zúñiga' : `${FIRST[index % FIRST.length]} ${LAST[(index * 3) % LAST.length]} ${n}`,
      email: `persona${n}@infosgroup.com`,
      level: n % 11 === 0 ? null : (n % 4) + 1,
      status,
      clientRoleId: projectId ? CLIENT_ROLES[n % 2].id : null,
      leaderId: projectId ? LEADERS[n % 2].id : null,
      projectId,
      hireDate: '2025-06-02',
      assignmentEnd: assignmentEndFor(n, projectId),
      indefinite: Boolean(projectId) && n % 5 === 0,
      positionId: 4,
      workModeId: projectId === 31 ? null : 1,
      genderId: (n % 2) + 1,
      fieldsToFix: projectId === 31 ? ['assignment.projectId', 'workModeId'] : [],
      version: 1,
    }
  })
}

/** Lo que trae el import cuando la modalidad no venía en el planner (CA-08) */
const NOT_SPECIFIED_WORK_MODE: Named = { id: 99, name: 'No especificado' }

const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const byId = <T extends { id: number }>(items: T[], id: number | null) => items.find((item) => item.id === id) ?? null
const named = (item: Named | null) => (item ? { id: item.id, name: item.name } : null)

interface Reply {
  status: number
  body: unknown
}

interface Handler {
  method: string
  path: RegExp
  reply: (match: RegExpExecArray, params: URLSearchParams, body: unknown) => Reply
}

const NO_NOTICE = { status: 'NONE', audience: null, stage: null, date: null }

/** Ends of the next 30 days as GET /insights/dashboard/summary sends them, nearest first */
export const UPCOMING_ENDS = [
  {
    id: 'PROBATION_END-41', type: 'PROBATION_END', date: addDays(3), daysRemaining: 3,
    resource: { id: 41, employeeNumber: '1088', name: 'Iván Castrellón', clientRole: 'QA Funcional' }, resourceCount: 1,
    client: { id: 7, name: 'TIGO' }, project: { id: 15, name: 'Tigo' }, leader: { id: 755, name: 'Lorena Batista' }, notice: NO_NOTICE,
  },
  {
    id: 'CONTRACT_END-22', type: 'CONTRACT_END', date: addDays(24), daysRemaining: 24,
    resource: null, resourceCount: 2,
    client: { id: 2, name: 'BANESCO' }, project: { id: 22, name: 'Programa de automatización (DEYEL)' }, leader: null, notice: NO_NOTICE,
  },
]

function addDays(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

export interface ApiCall {
  method: string
  path: string
  params: URLSearchParams
  body: unknown
}

export class FakeApi {
  readonly resources: FakeResource[]
  readonly calls: ApiCall[] = []
  readonly unhandled: string[] = []
  private failures: { match: RegExp; status: number; body: unknown; times: number }[] = []
  private delays: { match: RegExp; ms: number }[] = []
  /** `upcomingEnds` of the Tablero summary (SCRUM-260); a test can replace it before opening the page */
  upcomingEnds: unknown[] = UPCOMING_ENDS

  constructor(resources = buildResources()) {
    this.resources = resources
  }

  /** Las próximas `times` llamadas cuyo "METHOD /ruta" coincida responden con `status` */
  fail(match: RegExp, status = 500, body: unknown = { code: 'INTERNAL', detail: 'Error simulado' }, times = 1): void {
    this.failures.push({ match, status, body, times })
  }

  /** Demora las respuestas cuyo "METHOD /ruta?query" coincida (para probar respuestas desordenadas) */
  delay(match: RegExp, ms: number): void {
    this.delays.push({ match, ms })
  }

  clearFailures(): void {
    this.failures = []
  }

  /** Simula que otra persona guardó el registro después de que se abrió */
  touch(id: number, changes: Partial<FakeResource> = {}): void {
    const resource = this.resources.find((item) => item.id === id)
    if (resource) Object.assign(resource, changes, { version: resource.version + 1 })
  }

  callsTo(method: string, path: RegExp): ApiCall[] {
    return this.calls.filter((call) => call.method === method && path.test(call.path))
  }

  async install(page: Page): Promise<void> {
    await page.route('**/api/v1/**', (route) => this.handle(route))
  }

  private situation(resource: FakeResource): SituationCode {
    if (!resource.projectId) return 'SIN_PROYECTO'
    if (resource.assignmentEnd && resource.assignmentEnd < '2026-11-19') return 'PENDIENTE_CONFIRMACION'
    return 'ASIGNADO'
  }

  private group(resource: FakeResource): number {
    const project = byId(PROJECTS, resource.projectId)
    if (!project) return 1
    return project.active ? 2 : 0
  }

  private listItem(resource: FakeResource) {
    const project = byId(PROJECTS, resource.projectId)
    const client = project ? byId(CLIENTS, project.clientId) : null
    const situation = this.situation(resource)
    return {
      id: resource.id,
      employeeNumber: resource.employeeNumber,
      name: resource.name,
      level: resource.level,
      clientRole: byId(CLIENT_ROLES, resource.clientRoleId)?.name ?? null,
      leader: named(byId(LEADERS, resource.leaderId)),
      status: { code: resource.status, label: STATUS_LABEL[resource.status] },
      situation: { code: situation, label: SITUATION_LABEL[situation] },
      hireDate: resource.hireDate,
      onProbation: false,
      probationEndDate: null,
      projectId: resource.projectId,
      assignmentStart: project ? [project.start, resource.hireDate].sort((a, b) => a.localeCompare(b))[1] : null,
      assignmentEnd: resource.assignmentEnd,
      indefinite: resource.indefinite,
      daysToAssignmentEnd: null,
      project: named(project),
      client: named(client),
      projectActive: project ? project.active : null,
    }
  }

  private detail(resource: FakeResource) {
    const project = byId(PROJECTS, resource.projectId)
    const client = project ? byId(CLIENTS, project.clientId) : null
    const workMode = (CATALOGS['work-modes'] as Named[]).find((item) => item.id === resource.workModeId) ?? null
    const situation = this.situation(resource)
    return {
      id: resource.id,
      employeeNumber: resource.employeeNumber,
      name: resource.name,
      email: resource.email,
      jobTitle: null,
      position: (CATALOGS.positions as Named[]).find((item) => item.id === resource.positionId) ?? null,
      level: resource.level,
      businessUnit: null,
      workMode: workMode ?? NOT_SPECIFIED_WORK_MODE,
      gender: (CATALOGS.genders as Named[]).find((item) => item.id === resource.genderId) ?? null,
      talentReview: null,
      hireDate: resource.hireDate,
      onProbation: false,
      probationEndDate: '2025-08-31',
      status: { code: resource.status, label: STATUS_LABEL[resource.status] },
      situation: { code: situation, label: SITUATION_LABEL[situation] },
      assignment: project
        ? {
            client: named(client),
            project: { id: project.id, name: project.name, contractEndDate: project.contractEndDate },
            leader: named(byId(LEADERS, resource.leaderId)),
            clientRole: named(byId(CLIENT_ROLES, resource.clientRoleId)),
            equipment: null,
            endDate: resource.assignmentEnd,
            indefinite: resource.indefinite,
            clientContactEmail: null,
          }
        : null,
      termination: resource.status === 'BAJA' ? { date: '2026-10-31', reason: { id: 1, name: 'Renuncia' } } : null,
      fieldsToFix: resource.fieldsToFix,
      npdLead: resource.npdLead ?? false,
      version: resource.version,
      updatedAt: '2026-11-10T15:00:00Z',
      updatedBy: 'lbatista',
    }
  }

  private search(params: URLSearchParams) {
    const q = normalize(params.get('q') ?? '')
    const statuses = params.getAll('status')
    const situations = params.getAll('situation')
    const numberParam = (key: string) => (params.has(key) ? Number(params.get(key)) : null)
    const clientId = numberParam('clientId')
    const projectId = numberParam('projectId')
    const leaderId = numberParam('leaderId')
    const clientRoleId = numberParam('clientRoleId')
    const level = numberParam('level')

    const matches = this.resources
      .filter((resource) => {
        const item = this.listItem(resource)
        const text = normalize([item.name, item.employeeNumber, item.project?.name, item.client?.name].join(' '))
        return (!q || text.includes(q))
          && (statuses.length === 0 || statuses.includes(resource.status))
          && (situations.length === 0 || situations.includes(this.situation(resource)))
          && (clientId === null || item.client?.id === clientId)
          && (projectId === null || resource.projectId === projectId)
          && (leaderId === null || resource.leaderId === leaderId)
          && (clientRoleId === null || resource.clientRoleId === clientRoleId)
          && (level === null || resource.level === level)
      })
      .sort((a, b) => this.group(a) - this.group(b) || (a.assignmentEnd ?? '9999').localeCompare(b.assignmentEnd ?? '9999') || a.id - b.id)

    // Spring recorta en silencio cualquier size mayor a max-page-size (100)
    const size = Math.min(Number(params.get('size') ?? 25), 100)
    const number = Number(params.get('page') ?? 0)
    const pageItems = matches.slice(number * size, number * size + size)
    return {
      items: pageItems.map((resource) => this.listItem(resource)),
      groups: [],
      page: { number, size, totalElements: matches.length, totalPages: Math.ceil(matches.length / size) },
    }
  }

  private async handle(route: Route): Promise<void> {
    const request: Request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.replace(/^\/api\/v1/, '')
    const method = request.method()
    let body: unknown
    try { body = request.postDataJSON() } catch { body = request.postData() }
    this.calls.push({ method, path, params: url.searchParams, body })

    const key = `${method} ${path}`
    const keyWithQuery = `${key}?${url.searchParams.toString()}`
    const wait = Math.max(0, ...this.delays.filter((delay) => delay.match.test(keyWithQuery)).map((delay) => delay.ms))
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait))

    const failure = this.failures.find((item) => item.times > 0 && item.match.test(key))
    if (failure) {
      failure.times -= 1
      await route.fulfill({ status: failure.status, contentType: 'application/problem+json', body: JSON.stringify(failure.body) })
      return
    }

    const handler = this.handlers.find((candidate) => candidate.method === method && candidate.path.test(path))
    let reply: Reply = { status: 404, body: { code: 'NOT_FOUND', detail: `E2E: endpoint sin simular ${key}` } }
    if (handler) reply = handler.reply(handler.path.exec(path)!, url.searchParams, body)
    else this.unhandled.push(key)
    await route.fulfill({ status: reply.status, contentType: 'application/json', body: reply.body === undefined ? '' : JSON.stringify(reply.body) })
  }

  private terminate(id: string, body: unknown): Reply {
    const resource = this.findResource(id)
    if (!resource) return { status: 404, body: { code: 'NOT_FOUND', detail: 'No existe el recurso.' } }
    const input = body as { version: number; termination: { date: string; reasonId: number } }
    if (input.version !== resource.version) {
      return { status: 409, body: { code: 'CONCURRENT_MODIFICATION', detail: 'Otra persona guardó cambios.', updatedBy: 'lbatista' } }
    }
    resource.status = 'BAJA'
    resource.projectId = null
    resource.leaderId = null
    resource.clientRoleId = null
    resource.version += 1
    return { status: 200, body: this.detail(resource) }
  }

  private createNpdLead(body: unknown): Reply {
    const input = body as { employeeNumber: string; name: string; email: string | null; positionId: number; workModeId: number; genderId: number; hireDate: string; status: StatusCode }
    const resource: FakeResource = {
      id: 900 + this.resources.length,
      employeeNumber: input.employeeNumber,
      name: input.name,
      email: input.email,
      level: null,
      status: input.status,
      clientRoleId: null,
      leaderId: null,
      projectId: null,
      hireDate: input.hireDate,
      assignmentEnd: null,
      indefinite: false,
      positionId: input.positionId,
      workModeId: input.workModeId,
      genderId: input.genderId,
      fieldsToFix: [],
      version: 0,
      npdLead: true,
    }
    this.resources.push(resource)
    return { status: 201, body: this.detail(resource) }
  }

  /** Entradas del historial por recurso; cada recurso empieza con su rol inicial (cambio de rol automático) */
  historyEntries: Record<number, Record<string, unknown>[]> = {}

  private entriesOf(resourceId: number) {
    this.historyEntries[resourceId] ??= [{
      id: resourceId * 100,
      type: 'ROLE_CHANGE',
      date: '2025-02-03',
      title: null,
      description: null,
      loggedBy: 'Sistema',
      loggedAt: '2025-02-03T15:00:00Z',
      evaluation: null,
      incident: null,
      roleChange: { initial: true, previousRole: null, newRole: 'QA Funcional', previousLevel: null, newLevel: 2, client: 'BANESCO', project: 'Programa de automatización (DEYEL)' },
    }]
    return this.historyEntries[resourceId]
  }

  private timeline(resourceId: number, params: URLSearchParams) {
    const all = this.entriesOf(resourceId)
    const type = params.get('type')
    const from = params.get('from')
    const to = params.get('to')
    const items = all
      .filter((entry) => !type || entry.type === type)
      .filter((entry) => (!from || String(entry.date) >= from) && (!to || String(entry.date) <= to))
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    const count = (kind: string) => all.filter((entry) => entry.type === kind).length
    const paged = pageOf(items, params, 25)
    return {
      ...paged,
      range: { from: '2025-02-03', to: new Date().toISOString().slice(0, 10) },
      counts: { all: all.length, evaluation: count('EVALUATION'), recognition: count('RECOGNITION'), incident: count('INCIDENT'), roleChange: count('ROLE_CHANGE') },
    }
  }

  private timelineSummary(resourceId: number) {
    const all = this.entriesOf(resourceId)
    const of = (kind: string) => all.filter((entry) => entry.type === kind)
    const lastDate = (kind: string) => (of(kind).map((entry) => String(entry.date)).sort().at(-1) ?? null)
    return {
      probationEvaluation: { done: false, dueDate: '2025-05-04' },
      lastEvaluation: null,
      evaluations: { total: of('EVALUATION').length, probation: 0, additional: of('EVALUATION').length },
      recognitions: { total: of('RECOGNITION').length, lastDate: lastDate('RECOGNITION') },
      incidents: { total: of('INCIDENT').length, lastDate: lastDate('INCIDENT'), lastSeverity: null },
      currentRole: { role: 'QA Funcional', level: 2, since: '2025-02-03', previousLevel: null, previousRole: null },
    }
  }

  private logEntry(resourceId: number, kind: string, body: unknown): Reply {
    const input = body as Record<string, unknown>
    const today = new Date().toISOString().slice(0, 10)
    const base = { id: resourceId * 100 + this.entriesOf(resourceId).length, date: today, loggedBy: 'Usuaria E2E', loggedAt: new Date().toISOString(), evaluation: null, incident: null, roleChange: null }
    let entry: Record<string, unknown>
    if (kind === 'evaluations') {
      const talentReview = (CATALOGS['talent-reviews'] as Named[]).find((item) => item.id === input.talentReviewId)
      entry = { ...base, type: 'EVALUATION', title: null, description: input.comment ?? null, evaluation: { kind: input.kind, talentReview, rating: input.rating, feedbackSource: input.feedbackSource ?? null } }
    } else if (kind === 'incidents') {
      entry = { ...base, type: 'INCIDENT', title: input.title, description: input.description, incident: { type: input.type, severity: input.severity } }
    } else {
      entry = { ...base, type: 'RECOGNITION', title: input.title, description: input.description }
    }
    this.entriesOf(resourceId).push(entry)
    return { status: 201, body: entry }
  }

  private findResource(id: string): FakeResource | undefined {
    return this.resources.find((item) => item.id === Number(id))
  }

  private update(id: string, body: unknown): Reply {
    const resource = this.findResource(id)
    if (!resource) return { status: 404, body: { code: 'NOT_FOUND', detail: 'No existe el recurso.' } }
    const input = body as { version: number; name: string; level: number | null; status: StatusCode; workModeId: number; assignment: { projectId: number; leaderId: number } | null }
    if (input.version !== resource.version) {
      return { status: 409, body: { code: 'CONCURRENT_MODIFICATION', detail: 'Otra persona guardó el registro.', currentVersion: resource.version, updatedBy: 'lbatista' } }
    }
    Object.assign(resource, {
      name: input.name,
      level: input.level,
      status: input.status,
      workModeId: input.workModeId,
      projectId: input.assignment?.projectId ?? null,
      leaderId: input.assignment?.leaderId ?? null,
      fieldsToFix: [],
      version: resource.version + 1,
    })
    return { status: 200, body: this.detail(resource) }
  }

  private create(body: unknown): Reply {
    const input = body as { employeeNumber: string; name: string }
    const existing = this.resources.find((item) => item.employeeNumber === input.employeeNumber)
    if (existing) {
      return { status: 409, body: { code: 'EMPLOYEE_NUMBER_TAKEN', detail: 'Ya está registrado.', existingResourceId: existing.id, existingResourceName: existing.name } }
    }
    const created: FakeResource = { ...buildResources(1)[0], id: 9000 + this.resources.length, employeeNumber: input.employeeNumber, name: input.name, projectId: null, leaderId: null }
    this.resources.push(created)
    return { status: 201, body: this.detail(created) }
  }

  /** ProjectListItemResponse / ProjectResponse del backend para los proyectos simulados */
  private project(project: (typeof PROJECTS)[number]) {
    const client = CLIENTS.find((item) => item.id === project.clientId)!
    return {
      id: project.id,
      name: project.name,
      client: { id: client.id, name: client.name, isInternal: false },
      active: project.active,
      startDate: project.start,
      contractEndDate: project.contractEndDate,
      teamSize: this.resources.filter((item) => item.projectId === project.id && item.status !== 'BAJA').length,
    }
  }

  private projects(params: URLSearchParams): Reply {
    const includeInactive = params.get('includeInactive') === 'true'
    const items = PROJECTS.filter((project) => includeInactive || project.active)
      .map((project) => ({ ...this.project(project), daysToContractEnd: null, pendingConfirmation: 0, leads: [] }))
      .sort((a, b) => a.client.name.localeCompare(b.client.name) || a.name.localeCompare(b.name))
    const size = Number(params.get('size') ?? 25)
    const number = Number(params.get('page') ?? 0)
    return {
      status: 200,
      body: {
        items: items.slice(number * size, number * size + size),
        page: { number, size, totalElements: items.length, totalPages: Math.ceil(items.length / size) },
      },
    }
  }

  /** Tablero summary (SCRUM-256 and SCRUM-260): the «Vencen en 30 días» card is the number of ends */
  /**
   * Tablero summary (SCRUM-256, 258, 260) computed from the same resources the roster serves, so a test
   * can check that the Tablero and Recursos agree (SCRUM-273: "chart counts match Recursos").
   */
  private dashboardSummary() {
    const active = this.resources.filter((item) => item.status !== 'BAJA')
    const withProject = active.filter((item) => item.projectId !== null)
    const projectOf = (id: number | null) => PROJECTS.find((project) => project.id === id)
    const clientIds = new Set(withProject.map((item) => projectOf(item.projectId)?.clientId))
    const withoutRole = active.filter((item) => item.clientRoleId === null).length
    return {
      indicators: {
        activeResources: active.length,
        clients: clientIds.size,
        activeProjects: new Set(withProject.map((item) => item.projectId)).size,
        internalClients: [],
        dueIn30Days: this.upcomingEnds.length,
        withoutClientRole: withoutRole,
        withoutClientRolePercent: active.length ? Math.round((withoutRole * 100) / active.length) : 0,
      },
      clients: CLIENTS.filter((client) => clientIds.has(client.id)).map((client) => ({
        id: client.id,
        name: client.name,
        internal: false,
        resources: withProject.filter((item) => projectOf(item.projectId)?.clientId === client.id).length,
      })),
      statuses: (Object.keys(STATUS_LABEL) as StatusCode[]).map((code) => ({
        code,
        label: STATUS_LABEL[code],
        resources: this.resources.filter((item) => item.status === code).length,
      })),
      situations: [
        { code: 'ASIGNADO', label: 'Asignado', resources: withProject.length },
        { code: 'SIN_PROYECTO', label: 'Sin proyecto', resources: active.length - withProject.length },
      ],
      roles: CLIENT_ROLES.map((role) => ({
        id: role.id,
        name: role.name,
        resources: active.filter((item) => item.clientRoleId === role.id).length,
      })),
      genders: [
        ...(CATALOGS.genders as Named[]).map((gender) => ({
          code: gender.name.charAt(0),
          label: gender.name,
          resources: active.filter((item) => item.genderId === gender.id).length,
        })),
        { code: 'NO_ESPECIFICADO', label: 'No especificado', resources: 0 },
      ],
      upcomingEnds: this.upcomingEnds,
    }
  }

  private clientProjects(clientId: string): Reply {
    const items = PROJECTS.filter((project) => project.clientId === Number(clientId) && project.active).map((project) => ({
      id: project.id,
      name: project.name,
      teamSize: this.resources.filter((item) => item.projectId === project.id).length,
      contractEndDate: project.contractEndDate,
    }))
    return { status: 200, body: { items } }
  }

  /** Endpoints del backend que usa el módulo Recursos, en el orden en que se comparan */
  private readonly handlers: Handler[] = [
    { method: 'GET', path: /^\/planner\/resources$/, reply: (_, params) => ({ status: 200, body: this.search(params) }) },
    { method: 'GET', path: /^\/planner\/resources\/npd-leads$/, reply: () => ({ status: 200, body: { items: LEADERS } }) },
    {
      method: 'GET',
      path: /^\/planner\/resources\/(\d+)$/,
      reply: ([, id]) => {
        const resource = this.findResource(id)
        return resource ? { status: 200, body: this.detail(resource) } : { status: 404, body: { code: 'NOT_FOUND', detail: 'No existe el recurso.' } }
      },
    },
    // SCRUM-220 · «Quitar del proyecto»: Estado Baja con motivo y fecha
    { method: 'POST', path: /^\/planner\/resources\/(\d+)\/termination$/, reply: ([, id], _, body) => this.terminate(id, body) },
    // SCRUM-242 · registro de Líder NPD (solo el empleado, sin proyecto)
    { method: 'POST', path: /^\/planner\/resources\/npd-leads$/, reply: (_, __, body) => this.createNpdLead(body) },
    // SCRUM-102, 60-63 · historial del colaborador
    { method: 'GET', path: /^\/history\/resources\/(\d+)\/timeline$/, reply: ([, id], params) => ({ status: 200, body: this.timeline(Number(id), params) }) },
    { method: 'GET', path: /^\/history\/resources\/(\d+)\/timeline\/summary$/, reply: ([, id]) => ({ status: 200, body: this.timelineSummary(Number(id)) }) },
    { method: 'POST', path: /^\/history\/resources\/(\d+)\/(evaluations|incidents|recognitions)$/, reply: ([, id, kind], _, body) => this.logEntry(Number(id), kind, body) },
    { method: 'PUT', path: /^\/planner\/resources\/(\d+)$/, reply: ([, id], _, body) => this.update(id, body) },
    { method: 'POST', path: /^\/planner\/resources$/, reply: (_, __, body) => this.create(body) },
    {
      method: 'GET',
      path: /^\/planner\/clients$/,
      reply: () => ({ status: 200, body: { items: CLIENTS.filter((client) => client.active).map((client) => ({ ...client, isInternal: false })) } }),
    },
    { method: 'GET', path: /^\/planner\/clients\/(\d+)\/projects$/, reply: ([, id]) => this.clientProjects(id) },
    {
      method: 'GET',
      path: /^\/planner\/catalogs\/([a-z-]+)$/,
      reply: ([, list]) => (CATALOGS[list] ? { status: 200, body: { items: CATALOGS[list] } } : { status: 404, body: { code: 'NOT_FOUND' } }),
    },
    { method: 'GET', path: /^\/planner\/upcoming-events\/summary$/, reply: () => ({ status: 200, body: { windowDays: 30, total: 0, nearest: [] } }) },
    { method: 'GET', path: /^\/history\/resources\/\d+\/last-change$/, reply: () => ({ status: 204, body: undefined }) },
    { method: 'GET', path: /^\/planner\/upcoming-events\/summary$/, reply: () => ({ status: 200, body: { windowDays: 30, total: 0, nearest: [] } }) },
    { method: 'GET', path: /^\/planner\/projects$/, reply: (_, params) => this.projects(params) },
    {
      method: 'GET',
      path: /^\/planner\/projects\/(\d+)$/,
      reply: ([, id]) => {
        const project = PROJECTS.find((item) => item.id === Number(id))
        return project ? { status: 200, body: this.project(project) } : { status: 404, body: { code: 'NOT_FOUND', detail: 'No existe el proyecto.' } }
      },
    },
    { method: 'GET', path: /^\/planner\/projects\/kpis$/, reply: () => ({ status: 200, body: { activeResources: 130, activeProjects: 3, activeClients: 2, endingSoon: 0 } }) },
    { method: 'GET', path: /^\/history\/resources\/\d+\/last-change$/, reply: () => ({ status: 204, body: undefined }) },
    { method: 'GET', path: /^\/insights\/dashboard\/summary$/, reply: () => ({ status: 200, body: this.dashboardSummary() }) },
    { method: 'GET', path: /^\/planner\/operations-status$/, reply: () => ({ status: 200, body: {} }) },
    // SCRUM-265/266 · Reporte mensual: GET /reports/monthly, /{period} y /{period}/movements
    { method: 'GET', path: /^\/reports\/monthly$/, reply: (_, params) => ({ status: 200, body: pageOf(MONTHLY_REPORTS, params, 12) }) },
    {
      method: 'GET',
      path: /^\/reports\/monthly\/(\d{4}-\d{2})$/,
      reply: ([, period]) => {
        const report = MONTHLY_REPORTS.find((item) => item.period === period)
        if (!report) return { status: 404, body: { code: 'NOT_FOUND', detail: `No existe el reporte de ${period}.` } }
        const netChange = report.hires === null || report.departures === null ? null : report.hires - report.departures
        return { status: 200, body: { ...report, netChange, series: MONTHLY_SERIES } }
      },
    },
    {
      method: 'GET',
      path: /^\/reports\/monthly\/(\d{4}-\d{2})\/movements$/,
      reply: ([, period], params) => ({ status: 200, body: pageOf(MONTHLY_MOVEMENTS[period] ?? [], params, 25) }),
    },
    // SCRUM-105 · Descarga del reporte mensual: POST /reports/monthly/{period}/downloads registra la auditoría
    {
      method: 'POST',
      path: /^\/reports\/monthly\/(\d{4}-\d{2})\/downloads$/,
      reply: ([, period], _, body) => {
        const report = MONTHLY_REPORTS.find((item) => item.period === period)
        if (!report || report.status !== 'GENERATED') {
          return { status: 404, body: { code: 'NOT_FOUND', detail: `El reporte de ${period} no está generado.` } }
        }
        const format = (body as { format?: string } | null)?.format
        if (format !== 'XLSX' && format !== 'PDF') {
          return { status: 400, body: { code: 'VALIDATION_FAILED', detail: 'Formato no válido.' } }
        }
        return { status: 204, body: undefined }
      },
    },
  ]
}
