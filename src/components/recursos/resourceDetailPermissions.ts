import { canEdit, canView } from '../../config/permissionMatrix'

export type ResourceDetailAction = 'edit' | 'audit' | 'history'

export function canPerformResourceAction(
  roles: readonly string[],
  action: ResourceDetailAction,
): boolean {
  if (action === 'edit') return canEdit(roles, 'resource-editor')
  if (action === 'audit') return canView(roles, 'audit')
  return canView(roles, 'collaborator-history')
}
