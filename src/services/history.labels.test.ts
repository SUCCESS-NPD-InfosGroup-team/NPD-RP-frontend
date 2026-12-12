import { describe, expect, it } from 'vitest'
import { incidentSeverityLabel, incidentTypeLabel } from './history.labels'

describe('history labels', () => {
  it.each([
    ['ATTENDANCE', 'Asistencia'],
    ['CONDUCT', 'Conducta'],
    ['WORK_QUALITY', 'Calidad del trabajo'],
    ['OTHER', 'Otro'],
  ])('translates the incident type %s', (code, label) => {
    expect(incidentTypeLabel(code)).toBe(label)
  })

  it.each([
    ['LOW', 'Baja'],
    ['MEDIUM', 'Media'],
    ['HIGH', 'Alta'],
  ])('translates the severity %s', (code, label) => {
    expect(incidentSeverityLabel(code)).toBe(label)
  })

  it('keeps an unknown code as it comes', () => {
    expect(incidentTypeLabel('NEW_TYPE')).toBe('NEW_TYPE')
    expect(incidentSeverityLabel('CRITICAL')).toBe('CRITICAL')
  })
})
