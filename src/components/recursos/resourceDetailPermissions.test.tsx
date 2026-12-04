import { describe, expect, it } from 'vitest'
import { canPerformResourceAction } from './resourceDetailPermissions'

describe('resource detail permissions', () => {
  it('allows every action for the Operations administrator', () => {
    expect(canPerformResourceAction(['operations-administrator'], 'edit')).toBe(true)
    expect(canPerformResourceAction(['operations-administrator'], 'audit')).toBe(true)
    expect(canPerformResourceAction(['operations-administrator'], 'history')).toBe(true)
  })

  it('allows Sales / Customer Success to view history without modifying it', () => {
    const role = 'customer-success'
    expect(canPerformResourceAction([role], 'history')).toBe(true)
    expect(canPerformResourceAction([role], 'edit')).toBe(false)
    expect(canPerformResourceAction([role], 'audit')).toBe(false)
  })

  it.each(['guest', 'npd-leader', 'unknown-role'])('does not allow actions for %s', (role) => {
    expect(canPerformResourceAction([role], 'edit')).toBe(false)
    expect(canPerformResourceAction([role], 'audit')).toBe(false)
    expect(canPerformResourceAction([role], 'history')).toBe(false)
  })

  it('denies access for legacy role labels', () => {
    expect(canPerformResourceAction(['NPD Lead'], 'history')).toBe(false)
    expect(canPerformResourceAction(['Operations administrator'], 'audit')).toBe(false)
  })
})
