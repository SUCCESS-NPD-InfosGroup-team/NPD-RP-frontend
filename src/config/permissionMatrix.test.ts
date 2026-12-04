import { describe, expect, it } from 'vitest'
import {
  canDo,
  canEdit,
  canView,
  getAccessLevel,
  PERMISSION_MATRIX,
  PERMISSION_ROLES,
} from './permissionMatrix'

describe('permission matrix', () => {
  it('defines exactly the three platform roles and screens in display order', () => {
    expect(PERMISSION_ROLES).toEqual([
      'operations-administrator',
      'customer-success',
      'guest',
    ])
    expect(PERMISSION_MATRIX.map(({ title }) => title)).toEqual([
      'Iniciar sesión',
      'Recursos (Roster y Tabla)',
      'Detalle del recurso',
      'Arribos próximos',
      'Proyectos (lista y detalle)',
      'Registrar / editar recurso',
      'Tablero y reporte mensual',
      'Auditoría del registro',
      'Usuarios y roles',
      'Avisos por correo',
      'Historial del colaborador',
    ])

    const matrixText = JSON.stringify(PERMISSION_MATRIX).toLocaleLowerCase('es')
    expect(matrixText).not.toContain('vacaciones')
    expect(matrixText).not.toContain('infosweb')
    expect(matrixText).not.toContain('riesgo de rotación')
  })

  it('defaults to deny for unknown roles, screens and actions', () => {
    expect(canView('npd-leader', 'resources')).toBe(false)
    expect(canView('guest', 'not-in-the-matrix')).toBe(false)
    expect(canEdit(undefined, 'resources')).toBe(false)
    expect(canDo('guest', 'unlisted-action')).toBe(false)
    expect(getAccessLevel(undefined, 'resources')).toBeUndefined()
    expect(getAccessLevel('guest', 'not-in-the-matrix')).toBeUndefined()
  })

  it('grants planner read access to Sales and Guest while keeping writes restricted', () => {
    expect(getAccessLevel('customer-success', 'resources')).toBe('solo-lectura')
    expect(getAccessLevel('guest', 'resource-detail')).toBe('solo-lectura')
    expect(canView('guest', 'arrivals')).toBe(true)
    expect(canEdit('customer-success', 'resources')).toBe(false)
    expect(canEdit('operations-administrator', 'resources')).toBe(true)
  })

  it('keeps project actions granular and independent from screen access', () => {
    expect(canView('guest', 'projects')).toBe(true)
    expect(canDo(['guest', 'customer-success'], 'projects-view-export')).toBe(true)
    expect(canDo('operations-administrator', 'projects-create-edit')).toBe(true)
    expect(canDo('guest', 'projects-create-edit')).toBe(false)
    expect(canDo('customer-success', 'projects-assign-collaborators')).toBe(false)
    expect(canDo('operations-administrator', 'users-manage')).toBe(true)
  })

  it('allows Sales to view collaborator history but denies it to Guest', () => {
    expect(canView('customer-success', 'collaborator-history')).toBe(true)
    expect(canEdit('customer-success', 'collaborator-history')).toBe(false)
    expect(canView('guest', 'collaborator-history')).toBe(false)
  })
})
