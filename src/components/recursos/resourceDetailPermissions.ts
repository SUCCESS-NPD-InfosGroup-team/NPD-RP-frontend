import { canEdit, canView } from '../../config/permissionMatrix'

export type ResourceDetailAction = 'edit' | 'audit' | 'history' | 'extend-end-date' | 'remove-from-project'

export function canPerformResourceAction(
  roles: readonly string[],
  action: ResourceDetailAction,
): boolean {
  if (action === 'edit') return canEdit(roles, 'resource-editor')
  if (action === 'extend-end-date' || action === 'remove-from-project') return canEdit(roles, 'resource-editor')
  if (action === 'audit') return canView(roles, 'audit')
  return canView(roles, 'collaborator-history')
}
