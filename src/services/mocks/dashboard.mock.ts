// TEMPORAL SCRUM-257: eliminar al conectar la API real
import { addDaysIso, todayIso } from '../../utils/dates'
import type { ArrivalEvent } from '../arrivals.types'
import type { DashboardSummary } from '../dashboard.types'

const noNotice: ArrivalEvent['notice'] = { status: 'NONE', audience: null, stage: null, date: null }

// Same people and projects as the Arribos mock, so «Ver todos en Arribos» lands on matching rows
function upcomingEnd(
  daysRemaining: number,
  type: 'CONTRACT_END' | 'ASSIGNMENT_END' | 'PROBATION_END',
  who: { id: string; name: string } | { count: number },
  client: string,
  project: string,
): ArrivalEvent {
  const person = 'id' in who
  return {
    id: `${type}-${person ? who.id : project}`,
    type,
    date: addDaysIso(todayIso(), daysRemaining),
    daysRemaining,
    resource: person ? { id: who.id, employeeNumber: who.id, name: who.name, clientRole: 'QA Funcional' } : null,
    resourceCount: person ? 1 : who.count,
    client,
    project,
    leader: null,
    notice: noNotice,
  }
}

const upcomingEnds: ArrivalEvent[] = [
  upcomingEnd(11, 'PROBATION_END', { id: '1078', name: 'Iván Castrellón' }, 'Aurora Labs', 'Atlas Norte'),
  upcomingEnd(24, 'CONTRACT_END', { count: 2 }, 'Bruma Foods', 'Bruma Digital'),
  upcomingEnd(24, 'ASSIGNMENT_END', { id: '1045', name: 'Ana Torres' }, 'Bruma Foods', 'Bruma Digital'),
]

export const dashboardMockSummary: DashboardSummary = {
  indicators: {
    activeResources: 161,
    clients: 6,
    activeProjects: 8,
    internalClients: ['NPD-ADMINISTRACION'],
    dueIn30Days: 3,
    withoutClientRole: 46,
    withoutClientRolePercent: 29,
  },
  clients: [
    { id: 'client-aurora', name: 'Aurora Labs', internal: false, resources: 30 },
    { id: 'client-bruma', name: 'Bruma Foods', internal: false, resources: 24 },
    { id: 'client-cobalto', name: 'Cobalto Retail', internal: false, resources: 20 },
    { id: 'client-delta', name: 'Delta Works', internal: false, resources: 18 },
    { id: 'client-efimero', name: 'Efímero Studio', internal: false, resources: 14 },
    { id: 'client-internal', name: 'NPD-ADMINISTRACION', internal: true, resources: 9 },
  ],
  statuses: [
    { code: 'ACTIVO', label: 'Activo', resources: 160 },
    { code: 'LICENCIA', label: 'Licencia', resources: 1 },
    { code: 'BAJA', label: 'Baja', resources: 1 },
  ],
  situations: [
    { code: 'ASIGNADO', label: 'Asignado', resources: 151 },
    { code: 'PENDIENTE_CONFIRMACION', label: 'Pendiente de confirmación', resources: 7 },
    { code: 'SIN_PROYECTO', label: 'Sin proyecto', resources: 2 },
    { code: 'LIDER_NPD', label: 'Líder NPD', resources: 1 },
  ],
  roles: [
    { id: '3', name: 'QA Funcional', resources: 72 },
    { id: '5', name: 'QA Automatizador', resources: 20 },
    { id: '8', name: 'Analista de Sistemas de Negocios Jr.', resources: 13 },
    { id: '9', name: 'Consultor Administrador de Proyectos', resources: 3 },
    { id: '12', name: 'Consultor de Análisis de Sistemas', resources: 2 },
    { id: '14', name: 'Analista de Datos', resources: 1 },
    { id: '17', name: 'Especialista de Soporte', resources: 1 },
    { id: '18', name: 'Ingeniero de Software', resources: 1 },
    { id: '21', name: 'Scrum Master', resources: 1 },
    { id: '25', name: 'UX Designer', resources: 1 },
  ],
  genders: [
    { code: 'F', label: 'Femenino', resources: 68 },
    { code: 'M', label: 'Masculino', resources: 90 },
    { code: 'NO_ESPECIFICADO', label: 'No especificado', resources: 3 },
  ],
  upcomingEnds,
}

export const emptyDashboardMockSummary: DashboardSummary = {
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
  statuses: [
    { code: 'ACTIVO', label: 'Activo', resources: 0 },
    { code: 'LICENCIA', label: 'Licencia', resources: 0 },
    { code: 'BAJA', label: 'Baja', resources: 0 },
  ],
  situations: [
    { code: 'ASIGNADO', label: 'Asignado', resources: 0 },
    { code: 'PENDIENTE_CONFIRMACION', label: 'Pendiente de confirmación', resources: 0 },
    { code: 'SIN_PROYECTO', label: 'Sin proyecto', resources: 0 },
    { code: 'LIDER_NPD', label: 'Líder NPD', resources: 0 },
  ],
  roles: [],
  genders: [
    { code: 'F', label: 'Femenino', resources: 0 },
    { code: 'M', label: 'Masculino', resources: 0 },
    { code: 'NO_ESPECIFICADO', label: 'No especificado', resources: 0 },
  ],
  upcomingEnds: [],
}

export const dashboardMock = {
  getSummary(): Promise<DashboardSummary> {
    return Promise.resolve(dashboardMockSummary)
  },
}

export const emptyDashboardMock = {
  getSummary(): Promise<DashboardSummary> {
    return Promise.resolve(emptyDashboardMockSummary)
  },
}
