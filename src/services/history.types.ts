export type AuditLogAction = 'CREATE' | 'UPDATE'

export interface AuditLogFieldOption {
  field: string
  label: string
}

export interface AuditLogFieldValue {
  field: string
  label: string
  oldValue: string | null
  newValue: string | null
}

export interface AuditLogEntry {
  id: number
  action: AuditLogAction
  actor: string
  occurredAt: string
  fields: AuditLogFieldValue[]
}

export interface AuditLogFilters {
  actor?: string
  field?: string
  from?: string
  to?: string
}

export interface AuditLogPage {
  items: AuditLogEntry[]
  page: {
    number: number
    size: number
    totalElements: number
    totalPages: number
  }
  actors: string[]
  fields: AuditLogFieldOption[]
}

export type TimelineEntryType = 'EVALUATION' | 'RECOGNITION' | 'INCIDENT' | 'ROLE_CHANGE'
export type EvaluationKind = 'PROBATION' | 'ADDITIONAL'
export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH'

export interface TimelineFilters {
  type?: TimelineEntryType
  from?: string
  to?: string
}

export interface TimelineIdName {
  id: number
  name: string
}

export interface TimelineEvaluationDetail {
  kind: EvaluationKind
  talentReview: TimelineIdName
  rating: number
  feedbackSource: string | null
}

export interface TimelineIncidentDetail {
  type: IncidentType | null
  severity: IncidentSeverity
}

export interface TimelineRoleChangeDetail {
  initial: boolean
  previousRole: string | null
  newRole: string | null
  previousLevel: number | null
  newLevel: number | null
  client: string | null
  project: string | null
}

export interface TimelineEntry {
  id: number
  type: TimelineEntryType
  date: string
  title: string | null
  description: string | null
  loggedBy: string
  loggedAt: string
  evaluation: TimelineEvaluationDetail | null
  incident: TimelineIncidentDetail | null
  roleChange: TimelineRoleChangeDetail | null
}

export interface TimelineCounts {
  all: number
  evaluation: number
  recognition: number
  incident: number
  roleChange: number
}

export interface TimelineDateRange {
  from: string
  to: string
}

export interface TimelineApiResponse {
  items: TimelineEntry[]
  page: {
    number: number
    size: number
    totalElements: number
    totalPages: number
  }
  range: TimelineDateRange
  counts: TimelineCounts
}

export interface TimelinePage extends Omit<TimelineApiResponse, 'page'> {
  page: {
    number: number
    size: number
    totalElements: number
    totalPages: number
  }
}

export interface TimelineEvaluationSummary {
  date: string
  kind: EvaluationKind
  talentReview: TimelineIdName
  rating: number
}

export type TimelineProbationEvaluation =
  | {
    done: true
    dueDate: string | null
    date: string
    talentReview: TimelineIdName
  }
  | {
    done: false
    dueDate: string | null
  }

export interface TimelineSummary {
  probationEvaluation: TimelineProbationEvaluation
  lastEvaluation: TimelineEvaluationSummary | null
  evaluations: {
    total: number
    probation: number
    additional: number
  }
  recognitions: {
    total: number
    lastDate: string | null
  }
  incidents: {
    total: number
    lastDate: string | null
    lastSeverity: IncidentSeverity | null
  }
  currentRole: {
    role: string | null
    level: number | null
    since: string | null
    previousLevel: number | null
    previousRole: string | null
  }
}

  export interface TalentReviewOption {
  id: number
  name: string
}

export interface LogEvaluationRequest {
  kind: EvaluationKind
  talentReviewId: number
  rating: number
  feedbackSource?: string | null
  description?: string | null
}

export type IncidentType = 'ATTENDANCE' | 'CONDUCT' | 'WORK_QUALITY' | 'OTHER'

export interface LogIncidentRequest{
  title: string
  type: IncidentType
  severity: IncidentSeverity
  description: string
}

export interface LogRecognitionRequest {
  title: string
  description: string
}
