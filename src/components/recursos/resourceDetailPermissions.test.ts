import { describe, expect, it } from 'vitest'
import { canPerformResourceAction } from './resourceDetailPermissions'

describe('end-date extension permission', () => {
  it.each([
    ['operations-administrator', true],
    ['customer-success', false],
    ['guest', false],
  ])('allows %s: %s', (role, allowed) => {
    expect(canPerformResourceAction([role], 'extend-end-date')).toBe(allowed)
  })
})

describe('remove-from-project permission', () => {
  it.each([
    ['operations-administrator', true],
    ['customer-success', false],
    ['guest', false],
  ])('allows %s: %s', (role, allowed) => {
    expect(canPerformResourceAction([role], 'remove-from-project')).toBe(allowed)
  })
})
