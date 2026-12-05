import { apiFetch } from './api'
import { read } from './projects.api'
import type {
  CatalogItem,
  Catalogs,
  ExtendEndDateRequest,
  TerminateResourceRequest,
  NpdLeadRequest,
  ResourceLastChange,
  ResourceRequest,
  ResourceResponse,
  ResourceUpdateRequest,
} from './resources.types'

/** Each form list has its own endpoint in the planner module; all of them answer { items: [...] } */
const CATALOG_PATHS = {
  jobTitles: '/catalogs/job-titles',
  positions: '/catalogs/positions',
  businessUnits: '/catalogs/business-units',
  workModes: '/catalogs/work-modes',
  genders: '/catalogs/genders',
  talentReviews: '/catalogs/talent-reviews',
  clientRoles: '/catalogs/client-roles',
  equipment: '/catalogs/equipment',
  terminationReasons: '/catalogs/termination-reasons',
  statuses: '/catalogs/statuses',
  npdLeads: '/resources/npd-leads',
} as const satisfies Record<keyof Catalogs, string>

// Lists do not change during the session: cache each one, and forget it if it fails so it can be retried
const listCache = new Map<string, Promise<unknown[]>>()

function listItems<T>(path: string): Promise<T[]> {
  let request = listCache.get(path)
  if (!request) {
    request = apiFetch('planner', path)
      .then((response) => read<{ items: unknown[] }>(response))
      .then((body) => body.items)
      .catch((cause: unknown) => {
        listCache.delete(path)
        throw cause
      })
    listCache.set(path, request)
  }
  return request as Promise<T[]>
}

export const resourcesApi = {
  async getNpdLeads(): Promise<CatalogItem[]> {
    return listItems<CatalogItem>(CATALOG_PATHS.npdLeads)
  },
  async getClientRoles(): Promise<CatalogItem[]> {
    return listItems<CatalogItem>(CATALOG_PATHS.clientRoles)
  },
  /** Requests every form list in parallel */
  async getCatalogs(): Promise<Catalogs> {
    const keys = Object.keys(CATALOG_PATHS) as (keyof Catalogs)[]
    const lists = await Promise.all(keys.map((key) => listItems<CatalogItem>(CATALOG_PATHS[key])))
    return Object.fromEntries(keys.map((key, index) => [key, lists[index]])) as unknown as Catalogs
  },
  async createResource(input: ResourceRequest): Promise<ResourceResponse> {
    return read<ResourceResponse>(await apiFetch('planner', '/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }))
  },
  /**
   * Registers an NPD lead: only the employee record, marked (SCRUM-242). The «Líder NPD» list is read
   * again afterwards, so the lead can be chosen at once.
   */
  async registerNpdLead(input: NpdLeadRequest): Promise<ResourceResponse> {
    const saved = await read<ResourceResponse>(await apiFetch('planner', '/resources/npd-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }))
    listCache.delete(CATALOG_PATHS.npdLeads)
    return saved
  },
  /** Replaces the record (HU-02). A stale `version` answers 409 CONCURRENT_MODIFICATION */
  async updateResource(id: number | string, input: ResourceUpdateRequest): Promise<ResourceResponse> {
    const saved = await read<ResourceResponse>(await apiFetch('planner', `/resources/${encodeURIComponent(String(id))}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }))
    // The NPD lead mark may have changed, and with it the «Líder NPD» list
    if (input.npdLead != null) listCache.delete(CATALOG_PATHS.npdLeads)
    return saved
  },
  async extendEndDate(id: number | string, input: ExtendEndDateRequest): Promise<ResourceResponse> {
    return read<ResourceResponse>(await apiFetch(
      'planner',
      `/resources/${encodeURIComponent(String(id))}/end-date-extension`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    ))
  },
  async getTerminationReasons(): Promise<CatalogItem[]> {
    return listItems<CatalogItem>(CATALOG_PATHS.terminationReasons)
  },
  async terminateResource(id: number | string, input: TerminateResourceRequest): Promise<ResourceResponse> {
    return read<ResourceResponse>(await apiFetch(
      'planner',
      `/resources/${encodeURIComponent(String(id))}/termination`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    ))
  },
  async getResource(id: number | string, signal?: AbortSignal): Promise<ResourceResponse> {
    return read<ResourceResponse>(await apiFetch(
      'planner',
      `/resources/${encodeURIComponent(String(id))}`,
      { signal },
    ))
  },
  async fetchLastChange(id: number | string, signal?: AbortSignal): Promise<ResourceLastChange | null> {
    const response = await apiFetch(
      'history',
      `/resources/${encodeURIComponent(String(id))}/last-change`,
      { signal },
    )
    if (response.status === 204) return null
    return read<ResourceLastChange>(response)
  },
}

export function clearCatalogsCache(): void {
  listCache.clear()
}

export type ResourcesApi = typeof resourcesApi
