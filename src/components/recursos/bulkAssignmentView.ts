import type { BulkAssignProject, BulkAssignResource } from '../../hooks/useBulkAssign'

export function isMoveToProject(
  person: BulkAssignResource,
  project: BulkAssignProject | null | undefined,
): boolean {
  if (!project) return false
  if (person.currentProjectId !== undefined) {
    return person.currentProjectId !== null && person.currentProjectId !== project.id
  }
  return Boolean(person.currentProjectName
    && (person.currentProjectName !== project.name || person.currentClientName !== project.client.name))
}
