import { apiFetch } from './api'
import type {
  ApiError,
  Client,
  ClientProject,
  CreateProjectInput,
  Page,
  Project,
  ProjectFilters,
  ProjectOption,
  ProjectsSummary,
} from './projects.types'
import { ApiRequestError } from './projects.types'

function appendFilters(params: URLSearchParams, filters: ProjectFilters): void {
  if (filters.clientId && /^\d+$/.test(filters.clientId)) params.set('clientId', filters.clientId)
  if (filters.leadId && /^\d+$/.test(filters.leadId)) params.set('leaderId', filters.leadId)
  if (filters.contractEnd === 'next30') params.set('contractEnd', 'NEXT_30_DAYS')
  if (filters.contractEnd === 'none') params.set('contractEnd', 'NONE')
  if (filters.search?.trim()) params.set('search', filters.search.trim())
  if (filters.includeInactive !== undefined) params.set('includeInactive', String(filters.includeInactive))
}

function query(filters: ProjectFilters, page: number): string {
  const params = new URLSearchParams({ page: String(Math.max(page - 1, 0)), size: '25' })
  appendFilters(params, filters)
  return params.toString()
}

interface ApiProject {
  id: number
  name: string
  client: { id: number; name: string; isInternal: boolean }
  active: boolean
  startDate: string
  contractEndDate: string | null
  daysToContractEnd?: number | null
  nextAssignmentEnd?: string | null
  teamSize: number
  /** Only in the list: GET /projects/{id} and POST /projects return a ProjectResponse without them */
  pendingConfirmation?: number
  indefiniteCount?: number
  leads?: Array<{ id: number; name: string }>
}

interface ApiPage<T> {
  items: T[]
  page: { number: number; size: number; totalElements: number; totalPages: number }
}

interface ApiProjectKpis {
  projects: number
  clients: number
  withoutTeam: number
  contractEndingSoon: number
  collaboratorsWithoutProject: number
}

function mapProject(project: ApiProject): Project {
  const leads = project.leads ?? []
  return {
    id: String(project.id),
    name: project.name,
    client: { ...project.client, id: String(project.client.id) },
    teamSize: project.teamSize,
    members: [],
    leads: leads.map((lead) => lead.name),
    leadIds: leads.map((lead) => lead.id),
    startDate: project.startDate,
    contractEnd: project.contractEndDate,
    daysToContractEnd: project.daysToContractEnd,
    nextAssignmentEnd: project.nextAssignmentEnd,
    indefiniteCount: project.indefiniteCount,
    pendingCount: project.pendingConfirmation ?? 0,
    active: project.active,
  }
}

function toProjectOption(project: ApiProject): ProjectOption {
  return {
    id: String(project.id),
    name: project.name,
    client: { id: String(project.client.id), name: project.client.name },
    teamSize: project.teamSize,
    contractEndDate: project.contractEndDate,
  }
}

/** Largest page the backend serves (spring.data.web.pageable.max-page-size) */
const MAX_PAGE_SIZE = 100

export async function read<T>(response: Response): Promise<T> {
  if (response.ok) return response.json() as Promise<T>
  const body = await response.json().catch(() => ({})) as Partial<ApiError>
  throw new ApiRequestError({
    status: response.status,
    code: body.code ?? 'API_ERROR',
    detail: body.detail ?? 'No se pudo completar la operación.',
    title: body.title,
    errors: body.errors,
    field: body.field,
    existingProjectId: body.existingProjectId,
    existingResourceId: body.existingResourceId,
    existingResourceName: body.existingResourceName,
    reason: body.reason,
    updatedBy: body.updatedBy,
    updatedAt: body.updatedAt,
    currentVersion: body.currentVersion,
    updatedFields: body.updatedFields,
  } satisfies ApiError)
}

export const projectsApi = {
  async listProjects(filters: ProjectFilters = {}, page = 1): Promise<Page<Project>> {
    const response = await read<ApiPage<ApiProject>>(await apiFetch('planner', `/projects?${query(filters, page)}`))
    return {
      items: response.items.map(mapProject),
      page: response.page.number + 1,
      pageSize: response.page.size,
      total: response.page.totalElements,
      totalPages: response.page.totalPages,
    }
  },
  async getKpis(filters: ProjectFilters = {}): Promise<ProjectsSummary> {
    const params = new URLSearchParams()
    appendFilters(params, filters)
    const response = await read<ApiProjectKpis>(
      await apiFetch('planner', `/projects/kpis?${params.toString()}`),
    )
    return {
      activeProjects: response.projects,
      activeClients: response.clients,
      contractEndingSoon: response.contractEndingSoon,
      withoutTeam: response.withoutTeam,
      unassignedPeople: response.collaboratorsWithoutProject,
    }
  },
  async createProject(input: CreateProjectInput): Promise<Project> {
    const response = await read<ApiProject>(await apiFetch('planner', '/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId: input.clientId && /^\d+$/.test(input.clientId) ? Number(input.clientId) : undefined,
        newClient: input.newClient,
        name: input.name,
        contractEndDate: input.contractEnd ?? null,
      }),
    }))
    return mapProject(response)
  },
  /** Every active project, ordered by client and then by project: step 1 of «Registrar recurso» */
  async listActiveProjects(): Promise<ProjectOption[]> {
    const projects: ProjectOption[] = []
    for (let page = 0; ; page += 1) {
      const params = new URLSearchParams({ page: String(page), size: String(MAX_PAGE_SIZE), includeInactive: 'false' })
      const response = await read<ApiPage<ApiProject>>(await apiFetch('planner', `/projects?${params.toString()}`))
      projects.push(...response.items.map(toProjectOption))
      if (page + 1 >= response.page.totalPages) return projects
    }
  },
  /** One project, to show it fixed in step 2 of «Registrar recurso» */
  async getProject(id: string): Promise<ProjectOption & { active: boolean }> {
    const response = await read<ApiProject>(await apiFetch('planner', `/projects/${encodeURIComponent(id)}`))
    return { ...toProjectOption(response), active: response.active }
  },
  async listClientProjects(clientId: string): Promise<ClientProject[]> {
    const response = await read<{ items: Array<Omit<ClientProject, 'id'> & { id: number }> }>(await apiFetch('planner', `/clients/${encodeURIComponent(clientId)}/projects`))
    return response.items.map((project) => ({ ...project, id: String(project.id) }))
  },
  async listClients(): Promise<Client[]> {
    const response = await read<{ items: Array<Omit<Client, 'id'> & { id: number }> }>(await apiFetch('planner', '/clients?active=true'))
    return response.items.map((client) => ({ ...client, id: String(client.id), active: true }))
  },
}

export type ProjectsApi = typeof projectsApi
