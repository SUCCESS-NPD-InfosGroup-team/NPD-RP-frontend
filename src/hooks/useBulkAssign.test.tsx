import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { BulkAssignmentApiError } from '../services/bulkAssignment.api'
import type { BulkAssignmentResponse } from '../services/bulkAssignment.types'
import { useBulkAssign, type BulkAssignProject, type BulkAssignResource } from './useBulkAssign'

const project: BulkAssignProject = {
  id: 7,
  name: 'Core QA',
  client: { id: 3, name: 'Banco Mercantil' },
  teamSize: 4,
  contractEndDate: '2027-03-31',
}

const response: BulkAssignmentResponse = {
  project: { id: 7, name: 'Core QA' },
  assigned: 1,
  added: 1,
  moved: 0,
  members: [{
    id: 890,
    name: 'Jorge Castillo',
    previousProject: null,
    endDate: '2027-03-31',
    indefinite: false,
    version: 3,
  }],
}

function person(
  employeeId: number,
  overrides: Partial<BulkAssignResource> = {},
): BulkAssignResource {
  return {
    employeeId,
    employeeNumber: String(employeeId),
    name: `Persona ${employeeId}`,
    statusCode: 'ACTIVO',
    version: 2,
    leaderId: 755,
    clientRoleName: 'QA Funcional',
    ...overrides,
  }
}

describe('useBulkAssign', () => {
  const assignMembers = vi.fn()

  beforeEach(() => {
    assignMembers.mockReset().mockResolvedValue(response)
  })

  it('keeps unique selected ids when selecting rows across pages', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))

    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.toggleGroup([person(744), person(744)]))

    expect(result.current.selectedCount).toBe(2)
    expect(result.current.selectedPeople.map(({ employeeId }) => employeeId)).toEqual([890, 744])
  })

  it('toggles only visible group members and preserves selections outside the group', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.toggleGroup([person(744), person(1092)]))

    expect(result.current.selectedPeople.map(({ employeeId }) => employeeId)).toEqual([890, 744, 1092])

    act(() => result.current.toggleGroup([person(744), person(1092)]))
    expect(result.current.selectedPeople.map(({ employeeId }) => employeeId)).toEqual([890])
  })

  it('rejects Baja people and enforces the 100-person limit', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(1, { statusCode: 'BAJA' })))

    expect(result.current.selectedCount).toBe(0)
    expect(result.current.selectionError).toContain('está en Baja')

    act(() => {
      for (let employeeId = 1; employeeId <= 100; employeeId += 1) {
        result.current.togglePerson(person(employeeId))
      }
      result.current.togglePerson(person(101))
    })

    expect(result.current.selectedCount).toBe(100)
    expect(result.current.selectionError).toContain('hasta 100')
  })

  it('prepares assignment rows without replacing the project contract fallback', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))

    expect(result.current.step).toBe('assignment')
    expect(result.current.project).toEqual(project)
    expect(result.current.defaults).toEqual({})
    expect(result.current.rows).toEqual([{
      employeeId: 890,
      employeeNumber: '890',
      name: 'Persona 890',
      version: 2,
      leaderId: 755,
      clientRoleName: 'QA Funcional',
    }])
    expect(result.current.rows[0]).not.toHaveProperty('equipmentId')
    expect(result.current.rows[0]).not.toHaveProperty('endDate')
  })

  it('initializes the add-collaborators end date from a future contract and preserves edits when returning', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project, '2999-03-31'))

    expect(result.current.defaults.endDate).toBe('2999-03-31')
    expect(result.current.rows[0].endDate).toBe('2999-03-31')

    act(() => result.current.updateRow(890, { endDate: '2999-04-30' }))
    act(() => result.current.setDefaults({ endDate: undefined }))
    act(() => result.current.backToProjectStep())
    act(() => result.current.chooseProject(project, '2999-03-31'))

    expect(result.current.defaults.endDate).toBeUndefined()
    expect(result.current.rows[0].endDate).toBe('2999-04-30')
  })

  it('does not initialize the assignment end date from a missing or expired contract', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject({ ...project, contractEndDate: '2000-01-01' }, '2000-01-01'))

    expect(result.current.defaults.endDate).toBeUndefined()
    expect(result.current.rows[0]).not.toHaveProperty('endDate')
  })

  it('blocks submission when no common or per-person leader is selected', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890, { leaderId: null })))
    act(() => result.current.chooseProject(project))

    await act(async () => result.current.submit())

    expect(assignMembers).not.toHaveBeenCalled()
    expect(result.current.errors.rows[890]?.[0]).toMatchObject({
      field: 'leaderId',
      code: 'REQUIRED',
    })
    expect(result.current.submitError?.code).toBe('VALIDATION_FAILED')
  })

  it('blocks a person already assigned to the selected project', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => {
      result.current.togglePerson(person(890, {
        currentProjectId: project.id,
        currentProjectName: project.name,
        currentClientName: project.client.name,
      }))
      result.current.chooseProject(project)
    })

    await act(async () => result.current.submit())

    expect(assignMembers).not.toHaveBeenCalled()
    expect(result.current.errors.rows[890]).toEqual([expect.objectContaining({
      field: 'employeeId',
      code: 'ALREADY_IN_PROJECT',
      message: 'La persona ya pertenece a este proyecto.',
    })])
    expect(result.current.submitError?.code).toBe('ALREADY_IN_PROJECT')
  })

  it('blocks submission when a selected resource has no version', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890, { version: undefined })))
    act(() => result.current.chooseProject(project))

    expect(result.current.rows).toEqual([{
      employeeId: 890,
      employeeNumber: '890',
      name: 'Persona 890',
      leaderId: 755,
      clientRoleName: 'QA Funcional',
    }])
    await act(async () => result.current.submit())

    expect(assignMembers).not.toHaveBeenCalled()
    expect(result.current.submitError?.code).toBe('VERSION_REQUIRED')
    expect(result.current.errors.rows[890]).toEqual([expect.objectContaining({
      field: 'version',
      code: 'VERSION_REQUIRED',
      message: expect.stringContaining('falta la versión'),
    })])
  })

  it('applies common values to rows and clears an edited field error', () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))
    act(() => result.current.setDefaults({ equipmentId: 1, indefinite: true }))
    act(() => result.current.applyDefaultsToAll())

    expect(result.current.rows[0]).toMatchObject({ equipmentId: 1, indefinite: true })

    act(() => result.current.updateRow(890, { equipmentId: 2 }))
    expect(result.current.rows[0].equipmentId).toBe(2)
  })

  it('maps all validation errors to their rows and common defaults', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => {
      result.current.togglePerson(person(890))
      result.current.togglePerson(person(744))
      result.current.chooseProject(project)
    })
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(400, {
      code: 'VALIDATION_FAILED',
      errors: [
        {
          field: 'leaderId',
          code: 'REQUIRED',
          message: 'Required field.',
          employeeId: 890,
          index: 0,
        },
        {
          field: 'defaults.endDate',
          code: 'DATE_IN_PAST',
          message: 'Selecciona una fecha futura.',
        },
      ],
    }))

    await act(async () => result.current.submit())

    expect(result.current.errors.rows[890]?.[0]).toMatchObject({ field: 'leaderId', index: 0 })
    expect(result.current.errors.rows[890]?.[0].message)
      .toBe('Selecciona un líder NPD para esta persona o en los valores para todos.')
    expect(result.current.errors.rows[744]).toBeUndefined()
    expect(result.current.errors.defaults[0]).toMatchObject({ field: 'defaults.endDate' })
    expect(result.current.submitError?.code).toBe('VALIDATION_FAILED')
  })

  it('preserves concurrency details and prevents a duplicate request', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))
    assignMembers.mockResolvedValue(response)

    await act(async () => {
      await Promise.all([result.current.submit(), result.current.submit()])
    })

    expect(assignMembers).toHaveBeenCalledTimes(1)
    expect(assignMembers).toHaveBeenCalledWith(7, {
      members: [{
        employeeId: 890,
        version: 2,
        leaderId: 755,
      }],
    })
    expect(result.current.result).toEqual(response)
    expect(result.current.isSubmitting).toBe(false)
  })

  it('surfaces forbidden and concurrent-modification errors', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))
    const conflict = {
      employeeId: 890,
      index: 0,
      currentVersion: 3,
      updatedAt: null,
    }
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(409, {
      code: 'CONCURRENT_MODIFICATION',
      members: [conflict],
    }))

    await act(async () => result.current.submit())

    expect(result.current.submitError?.message).toContain('cambiaron')
    expect(result.current.conflicts).toEqual([conflict])

    assignMembers.mockRejectedValue(new BulkAssignmentApiError(403, { code: 'FORBIDDEN' }))
    await act(async () => result.current.submit())
    expect(result.current.submitError?.message).toContain('No tienes permiso')
  })

  it('localizes inactive-project errors without dropping the request field', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(400, {
      code: 'INACTIVE_PROJECT',
      field: 'projectId',
    }))

    await act(async () => result.current.submit())

    expect(result.current.submitError?.message).toBe('El proyecto seleccionado está inactivo.')
    expect(result.current.errors.request).toEqual([])
  })

  it('explains when a selected project no longer exists', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => result.current.togglePerson(person(890)))
    act(() => result.current.chooseProject(project))
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(404, { code: 'NOT_FOUND' }))

    await act(async () => result.current.submit())

    expect(result.current.submitError?.message).toBe('El proyecto seleccionado ya no existe.')
  })

  it('maps every backend row validation code to a Spanish message without requiring server text', async () => {
    const errors = [
      ['employeeId', 'UNKNOWN_ID'],
      ['employeeId', 'TERMINATED'],
      ['employeeId', 'ALREADY_IN_PROJECT'],
      ['employeeId', 'DUPLICATED'],
      ['leaderId', 'REQUIRED'],
      ['leaderId', 'UNKNOWN_ID'],
      ['leaderId', 'INACTIVE_LEADER'],
      ['leaderId', 'SELF_LEADER'],
      ['leaderId', 'NOT_NPD_LEADER'],
      ['clientRoleId', 'UNKNOWN_ID'],
      ['clientRoleId', 'NOT_SPECIFIED_VALUE'],
      ['equipmentId', 'UNKNOWN_ID'],
      ['equipmentId', 'NOT_SPECIFIED_VALUE'],
      ['endDate', 'REQUIRED'],
      ['endDate', 'DATE_IN_PAST'],
      ['endDate', 'CONFLICTING_VALUES'],
      ['version', 'REQUIRED'],
    ].map(([field, code]) => ({
      field,
      code,
      employeeId: 890,
      index: 0,
    }))
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => {
      result.current.togglePerson(person(890))
      result.current.chooseProject(project)
    })
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(400, {
      code: 'VALIDATION_FAILED',
      errors,
    }))

    await act(async () => result.current.submit())

    expect(result.current.errors.rows[890]).toHaveLength(errors.length)
    expect(result.current.errors.rows[890]?.map(({ message }) => message)).toEqual(expect.arrayContaining([
      'El colaborador no existe.',
      'No se puede asignar una persona en Baja.',
      'La persona ya pertenece a este proyecto.',
      'La persona está duplicada en la solicitud.',
      'Selecciona un líder NPD para esta persona o en los valores para todos.',
      'El líder NPD seleccionado no existe.',
      'El líder NPD seleccionado está inactivo.',
      'Una persona no puede ser su propio líder.',
      'La persona seleccionada no tiene el rol de líder NPD.',
      'El rol seleccionado no existe.',
      'Selecciona un rol válido, no «No especificado».',
      'El equipo seleccionado no existe.',
      'Selecciona un equipo válido, no «No especificado».',
      'Indica una fecha fin o marca la asignación como indefinida.',
      'La fecha fin debe ser futura.',
      'Elige una fecha fin o indefinido, no ambos.',
      'Falta la versión del recurso. Recarga el roster antes de asignarlo.',
    ]))
  })

  it('localizes request-level member limits and defaults errors', async () => {
    const { result } = renderHook(() => useBulkAssign({ assignMembers }))
    act(() => {
      result.current.togglePerson(person(890))
      result.current.chooseProject(project)
    })
    assignMembers.mockRejectedValue(new BulkAssignmentApiError(400, {
      code: 'VALIDATION_FAILED',
      errors: [
        { field: 'members', code: 'REQUIRED' },
        { field: 'members', code: 'TOO_MANY' },
        { field: 'defaults.leaderId', code: 'NOT_NPD_LEADER' },
      ],
    }))

    await act(async () => result.current.submit())

    expect(result.current.errors.request.map(({ message }) => message)).toEqual([
      'Selecciona al menos un colaborador.',
      'No se pueden asignar más de 100 colaboradores.',
    ])
    expect(result.current.errors.defaults[0]?.message)
      .toBe('La persona seleccionada no tiene el rol de líder NPD.')
  })
})
