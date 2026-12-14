import { describe, expect, it } from 'vitest'
import { axisLabel, formatDate, formatDateTime, monthName, periodLabel, previousPeriod, signed } from './monthlyReport.format'

describe('monthlyReport.format', () => {
  it('names the months', () => {
    expect(monthName('2026-09')).toBe('septiembre')
    expect(periodLabel('2026-12')).toBe('Diciembre 2026')
    expect(previousPeriod('2026-01')).toBe('2025-12')
    expect(previousPeriod('2026-09')).toBe('2026-08')
  })

  it('shows the year on the first bar and on January', () => {
    expect(axisLabel('2025-11', 0)).toBe('nov 25')
    expect(axisLabel('2025-12', 1)).toBe('dic')
    expect(axisLabel('2026-01', 2)).toBe('ene 26')
  })

  it('formats dates and Bogota times as sent', () => {
    expect(formatDate('2026-09-07')).toBe('07 sep 2026')
    expect(formatDateTime('2026-10-01T06:00:00-05:00')).toBe('01 oct 2026, 06:00')
  })

  it('signs the net change', () => {
    expect(signed(3)).toBe('+3')
    expect(signed(-2)).toBe('−2')
    expect(signed(0)).toBe('0')
  })
})
