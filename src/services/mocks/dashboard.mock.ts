// TEMPORAL SCRUM-257: eliminar al conectar la API real
import type { DashboardSummary } from '../dashboard.types'

const summary: DashboardSummary = {
  indicators: {
    activeResources: 45,
    clients: 6,
    activeProjects: 8,
    internalClients: ['NPD-ADMINISTRACION'],
    dueIn30Days: 3,
    withoutClientRole: 12,
    withoutClientRolePercent: 27,
  },
  clients: [
    { id: 'client-aurora', name: 'Aurora Labs', internal: false, resources: 9 },
    { id: 'client-bruma', name: 'Bruma Foods', internal: false, resources: 7 },
    { id: 'client-cobalto', name: 'Cobalto Retail', internal: false, resources: 5 },
    { id: 'client-delta', name: 'Delta Works', internal: false, resources: 4 },
    { id: 'client-efimero', name: 'Efímero Studio', internal: false, resources: 3 },
    { id: 'client-internal', name: 'NPD-ADMINISTRACION', internal: true, resources: 2 },
  ],
}

export const dashboardMock = {
  getSummary(): Promise<DashboardSummary> {
    return Promise.resolve(summary)
  },
}
