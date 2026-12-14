import { describe, expect, it } from 'vitest'
import { daysText, roleName } from './noticeLabels'

describe('noticeLabels', () => {
  it('joins the days in Spanish', () => {
    expect(daysText([15])).toBe('15 días')
    expect(daysText([30, 15])).toBe('30 y 15 días')
    expect(daysText([30, 15, 7])).toBe('30, 15 y 7 días')
    expect(daysText([])).toBe('0 días')
  })

  it('names the roles, and leaves an unknown one as it is', () => {
    expect(roleName('customer-success')).toBe('Customer Success')
    expect(roleName('other')).toBe('other')
  })
})
