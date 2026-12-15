import { describe, expect, it } from 'vitest'
import { daysText, noticeSummary, roleName, shortDate } from './noticeLabels'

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

  it('summarizes each notice for the list', () => {
    expect(noticeSummary({ type: 'client-contract-end', sendDays: [30, 15], excludedCount: 1 }))
      .toBe('A Customer Success con copia a Operaciones · 30 y 15 días · 1 excluido')
    expect(noticeSummary({ type: 'probation-end', sendDays: [15], excludedCount: 0 }))
      .toBe('A Operaciones · 15 días antes del día 90')
    expect(noticeSummary({ type: 'assignment-end', sendDays: [30, 15, 7], excludedCount: 2 }))
      .toBe('A Customer Success · 30, 15 y 7 días · 2 excluidos')
  })

  it('writes the date of an exclusion in Bogota', () => {
    expect(shortDate('2026-12-02T03:00:00Z')).toBe('01/12/2026')
  })
})
