export interface CatalogItem {
  id: number
  name: string
}

export type ResourceStatusCode = 'ACTIVO' | 'LICENCIA' | 'BAJA'
/** LIDER_NPD: an NPD lead without a project, who is not a collaborator «Sin proyecto» (SCRUM-242) */
export type ResourceSituationCode = 'ASIGNADO' | 'PENDIENTE_CONFIRMACION' | 'SIN_PROYECTO' | 'LIDER_NPD'

export interface StatusOption<T extends string = string> {
  code: T
  label: string
}

export interface Catalogs {
  jobTitles: CatalogItem[]
  positions: CatalogItem[]
  businessUnits: CatalogItem[]
  workModes: CatalogItem[]
  genders: CatalogItem[]
  talentReviews: CatalogItem[]
  clientRoles: CatalogItem[]
  equipment: CatalogItem[]
  terminationReasons: CatalogItem[]
  npdLeads: CatalogItem[]
  statuses: StatusOption<ResourceStatusCode>[]
}

export interface AssignmentRequest {
  /** Must be an active project that already exists: the API never creates projects */
  projectId: number
  leaderId: number
  clientRoleId: number | null
  equipmentId: number | null
  endDate: string | null
  indefinite: boolean
  clientContactEmail: string | null
}

export interface ResourceRequest {
  employeeNumber: string
  name: string
  email: string | null
  jobTitleId: number | null
  positionId: number
  /** Stored as a smallint, not a catalog */
  level: number | null
  businessUnitId: number | null
  workModeId: number
  genderId: number
  talentReviewId: number | null
  hireDate: string
  /** Marked by the user; defaults to today being within the 90 days after hireDate */
  onProbation: boolean
  status: ResourceStatusCode
  termination: { date: string; reasonId: number } | null
  assignment: AssignmentRequest | null
}

/** PUT /planner/resources/{id}: the whole record plus the `version` that was read */
export interface ResourceUpdateRequest extends ResourceRequest {
  /** Marks or unmarks the person as NPD lead (SCRUM-242); null or absent keeps it */
  npdLead?: boolean | null
  version: number
}

/** POST /planner/resources/{id}/end-date-extension */
export interface ExtendEndDateRequest {
  version: number
  endDate?: string
  indefinite?: boolean
}

/** POST /planner/resources/{id}/termination: removes the resource from the project (Baja) */
export interface TerminateResourceRequest {
  version: number
  termination: { date: string; reasonId: number }
}

/** POST /planner/resources/npd-leads (SCRUM-242): only the employee record, marked as NPD lead */
export interface NpdLeadRequest {
  employeeNumber: string
  name: string
  email: string | null
  positionId: number
  workModeId: number
  genderId: number
  hireDate: string
  status: Exclude<ResourceStatusCode, 'BAJA'>
}

export interface ResourceResponse {
  id: number
  employeeNumber: string
  name: string
  email: string | null
  jobTitle: CatalogItem | null
  position: CatalogItem | null
  level: number | null
  businessUnit: CatalogItem | null
  workMode: CatalogItem | null
  gender: CatalogItem | null
  talentReview: CatalogItem | null
  hireDate: string
  onProbation: boolean
  probationEndDate: string | null
  status: StatusOption<ResourceStatusCode>
  situation: StatusOption<ResourceSituationCode>
  /** Marked as NPD lead: can be chosen in the «Líder NPD» selector (SCRUM-242) */
  npdLead?: boolean
  /** Collaborators not on Baja who have this person as NPD lead */
  collaborators?: number
  assignment: {
    client: CatalogItem
    project: CatalogItem & { contractEndDate: string | null }
    leader: CatalogItem | null
    clientRole: CatalogItem | null
    equipment: CatalogItem | null
    endDate: string | null
    indefinite: boolean
    clientContactEmail: string | null
    leaderEmployeeNumber?: string | null
    startDate?: string | null
    daysToEndDate?: number | null
    /** false when the leader is no longer an NPD lead: a current one must be chosen before saving */
    leaderNpdLead?: boolean
  } | null
  vacationMonth?: number | null
  termination: { date: string | null; reason: CatalogItem | null } | null
  fieldsToFix: string[]
  version: number
  updatedAt: string
  updatedBy: string
}

export type LastChangeAction = 'CREATE' | 'UPDATE'

export interface LastChangeField {
  field: string
  label: string
  oldValue: string | null
  newValue: string | null
}

export interface ResourceLastChange {
  action: LastChangeAction
  actor: string
  occurredAt: string
  fields: LastChangeField[]
}
