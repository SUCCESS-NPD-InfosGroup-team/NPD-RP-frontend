import { describe, expect, it } from 'vitest'
import { groupRolesForChart } from './roleChart.utils'

const roles = [
  { id: '1', name: 'Rol A', resources: 20 },
  { id: '2', name: 'Rol B', resources: 10 },
  { id: '3', name: 'Rol C', resources: 8 },
  { id: '4', name: 'Rol D', resources: 7 },
  { id: '5', name: 'Rol E', resources: 6 },
  { id: '6', name: 'Rol F', resources: 5 },
  { id: '7', name: 'Rol G', resources: 4 },
]

describe('groupRolesForChart', () => {
  it('keeps the first five API roles and groups the rest by role count and resources', () => {
    expect(groupRolesForChart(roles)).toEqual([
      { key: '1', label: 'Rol A', resources: 20 },
      { key: '2', label: 'Rol B', resources: 10 },
      { key: '3', label: 'Rol C', resources: 8 },
      { key: '4', label: 'Rol D', resources: 7 },
      { key: '5', label: 'Rol E', resources: 6 },
      { key: 'other-roles', label: 'Otros roles (2)', resources: 9 },
    ])
  })

  it('does not add an aggregate when there are exactly five roles', () => {
    expect(groupRolesForChart(roles.slice(0, 5))).toHaveLength(5)
    expect(groupRolesForChart(roles.slice(0, 5)).map(({ label }) => label))
      .toEqual(['Rol A', 'Rol B', 'Rol C', 'Rol D', 'Rol E'])
  })

  it('preserves all roles when fewer than five are provided', () => {
    expect(groupRolesForChart(roles.slice(0, 3))).toEqual([
      { key: '1', label: 'Rol A', resources: 20 },
      { key: '2', label: 'Rol B', resources: 10 },
      { key: '3', label: 'Rol C', resources: 8 },
    ])
  })

  it('returns an empty list when no roles are provided', () => {
    expect(groupRolesForChart([])).toEqual([])
  })
})
