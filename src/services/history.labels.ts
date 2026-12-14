import type { IncidentSeverity, IncidentType } from './history.types'

/** Etiquetas únicas para formulario, tarjeta y resumen del historial (SCRUM-61 CA-01 / CA-02) */
export const INCIDENT_TYPE_LABELS: Readonly<Record<IncidentType, string>> = {
  ATTENDANCE: 'Asistencia',
  CONDUCT: 'Conducta',
  WORK_QUALITY: 'Calidad del trabajo',
  OTHER: 'Otro',
}

export const INCIDENT_SEVERITY_LABELS: Readonly<Record<IncidentSeverity, string>> = {
  LOW: 'Baja',
  MEDIUM: 'Media',
  HIGH: 'Alta',
}

export function incidentTypeLabel(type: string): string {
  return INCIDENT_TYPE_LABELS[type as IncidentType] ?? type
}

export function incidentSeverityLabel(severity: string): string {
  return INCIDENT_SEVERITY_LABELS[severity as IncidentSeverity] ?? severity
}
