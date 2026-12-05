import { useCallback, useEffect, useMemo, useState } from 'react'
import { isAlreadyInProject, type BulkAssignRow, useBulkAssign } from '../../hooks/useBulkAssign'
import { getResourcesApi } from '../../services/resources'
import type { CatalogItem, Catalogs } from '../../services/resources.types'
import { formatDateInput, formatShortDate, fromIsoDate, todayIso, toIsoDate } from '../../utils/dates'
import { formatResourceDateTime } from './resourceDetailView'
import { isMoveToProject } from './bulkAssignmentView'
import { Button } from '../ui/Button'
import projectInfoIcon from '../../assets/bulk-assignment/step2-info.svg'
import projectWarningIcon from '../../assets/bulk-assignment/step2-warning.svg'
import previousProjectIcon from '../../assets/bulk-assignment/step2-source.svg'

type BulkAssignmentController = ReturnType<typeof useBulkAssign>

interface BulkAssignmentDataStepProps {
  assignment: BulkAssignmentController
}

function options(items: CatalogItem[]): Array<{ value: string; label: string }> {
  return items.map(({ id, name }) => ({ value: String(id), label: name }))
}

function errorFor(
  assignment: BulkAssignmentController,
  field: string,
  employeeId?: number,
): string | undefined {
  const errors = employeeId === undefined
    ? assignment.errors.defaults
    : assignment.errors.rows[employeeId] ?? []
  return errors.find((error) => error.field === field || error.field === `defaults.${field}`)?.message
}

function selectValue(value: number | undefined): string {
  return value === undefined ? '' : String(value)
}

function parseCatalogId(value: string): number | undefined {
  if (!value) return undefined
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function formatConflictDate(value: string | null | undefined): string {
  if (!value) return 'fecha no disponible'
  return Number.isNaN(Date.parse(value)) ? value : formatResourceDateTime(value, 'UTC')
}

function SelectControl({
  id,
  label,
  value,
  choices,
  disabled,
  error,
  placeholder = 'Selecciona una opción',
  visuallyHiddenLabel = false,
  onChange,
}: {
  id: string
  label: string
  value: string
  choices: Array<{ value: string; label: string }>
  disabled: boolean
  error?: string
  placeholder?: string
  visuallyHiddenLabel?: boolean
  onChange: (value: string) => void
}) {
  return (
    <label className="bulk-assignment-data__field" htmlFor={id}>
      <span className={visuallyHiddenLabel ? 'sr-only' : undefined}>{label}</span>
      <select
        id={id}
        value={value}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {choices.map((choice) => (
          <option key={choice.value} value={choice.value}>{choice.label}</option>
        ))}
      </select>
      {error && <small className="bulk-assignment-data__field-error" id={`${id}-error`}>{error}</small>}
    </label>
  )
}

function DateControl({
  id,
  label,
  value,
  disabled,
  error,
  visuallyHiddenLabel = false,
  onChange,
}: {
  id: string
  label: string
  value: string
  disabled: boolean
  error?: string
  visuallyHiddenLabel?: boolean
  onChange: (value: string) => void
}) {
  const [draft, setDraft] = useState<{
    sourceValue: string
    text: string
    touched: boolean
  } | null>(null)
  const activeDraft = !disabled && draft?.sourceValue === value ? draft : null
  const inputValue = activeDraft?.text ?? (value ? fromIsoDate(value) : '')

  const isoValue = toIsoDate(inputValue)
  const inputError = error ?? (activeDraft?.touched && inputValue && !isoValue
    ? 'Ingresa una fecha válida en formato dd/mm/aaaa.'
    : activeDraft?.touched && isoValue && isoValue <= todayIso()
      ? 'La fecha final debe ser futura.'
      : undefined)

  return (
    <label className="bulk-assignment-data__field" htmlFor={id}>
      <span className={visuallyHiddenLabel ? 'sr-only' : undefined}>{label}</span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={10}
        placeholder="dd/mm/aaaa"
        value={inputValue}
        disabled={disabled}
        aria-invalid={Boolean(inputError)}
        aria-describedby={inputError ? `${id}-error` : undefined}
        onChange={(event) => {
          const nextInputValue = formatDateInput(event.target.value)
          setDraft({ sourceValue: value, text: nextInputValue, touched: false })
          const nextIsoValue = toIsoDate(nextInputValue)
          if (!nextInputValue || nextIsoValue) onChange(nextIsoValue ?? '')
        }}
        onBlur={(event) => {
          const nextInputValue = formatDateInput(event.currentTarget.value)
          const nextIsoValue = toIsoDate(nextInputValue)
          if (nextIsoValue) {
            onChange(nextIsoValue)
            setDraft({ sourceValue: nextIsoValue, text: nextInputValue, touched: true })
          } else {
            onChange('')
            setDraft({ sourceValue: '', text: nextInputValue, touched: true })
          }
        }}
      />
      {inputError && <small className="bulk-assignment-data__field-error" id={`${id}-error`}>{inputError}</small>}
    </label>
  )
}

export function BulkAssignmentDataStep({ assignment }: Readonly<BulkAssignmentDataStepProps>) {
  const [catalogs, setCatalogs] = useState<Catalogs | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const fetchCatalogs = useCallback(async () => {
    const api = await getResourcesApi()
    return api.getCatalogs()
  }, [])

  const loadCatalogs = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      setCatalogs(await fetchCatalogs())
    } catch {
      setLoadError('No se pudieron cargar los catálogos. Intenta de nuevo.')
    } finally {
      setLoading(false)
    }
  }, [fetchCatalogs])

  useEffect(() => {
    let active = true
    void fetchCatalogs()
      .then((response) => {
        if (active) setCatalogs(response)
      })
      .catch(() => {
        if (active) setLoadError('No se pudieron cargar los catálogos. Intenta de nuevo.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fetchCatalogs])

  const leaderOptions = useMemo(() => options(catalogs?.npdLeads ?? []), [catalogs])
  const roleOptions = useMemo(() => options(catalogs?.clientRoles ?? []), [catalogs])
  const equipmentOptions = useMemo(() => options(catalogs?.equipment ?? []), [catalogs])
  const controlsDisabled = loading || Boolean(loadError)
  const { rows, updateRow } = assignment
  const project = assignment.project
  const movingPeople = assignment.selectedPeople.filter((person) => isMoveToProject(person, project))
  const canIdentifyConflicts = assignment.conflicts.length > 0
    && assignment.conflicts.every((conflict) => conflict.employeeId !== undefined
      && assignment.selectedPeople.some((person) => person.employeeId === conflict.employeeId))
  const conflictsByEmployeeId = new Map<number, (typeof assignment.conflicts)[number]>()
  if (canIdentifyConflicts) {
    assignment.conflicts.forEach((conflict) => {
      if (conflict.employeeId !== undefined) conflictsByEmployeeId.set(conflict.employeeId, conflict)
    })
  }

  useEffect(() => {
    if (!catalogs) return
    for (const row of rows) {
      if (row.clientRoleId !== undefined || !row.clientRoleName) continue
      const matchedRole = catalogs.clientRoles.find(
        (role) => role.name.trim().toLocaleLowerCase() === row.clientRoleName?.trim().toLocaleLowerCase(),
      )
      if (matchedRole) updateRow(row.employeeId, { clientRoleId: matchedRole.id })
    }
  }, [catalogs, rows, updateRow])

  function updateDefault(field: 'leaderId' | 'clientRoleId' | 'equipmentId', value: string): void {
    assignment.setDefaults({ [field]: parseCatalogId(value) })
  }

  function updateRowValue(
    row: BulkAssignRow,
    field: 'leaderId' | 'clientRoleId' | 'equipmentId',
    value: string,
  ): void {
    assignment.updateRow(row.employeeId, { [field]: parseCatalogId(value) })
  }

  return (
    <section className="bulk-assignment-data" aria-label="Datos de la asignación">
      {project && (
        <aside className="bulk-assignment-data__project" role="note" aria-label="Información del proyecto">
          <img src={projectInfoIcon} alt="" aria-hidden="true" />
          <p>
            Proyecto: <strong>{project.client.name} · {project.name}</strong>
            {project.contractEndDate && <> · fin de contrato {formatShortDate(project.contractEndDate, true)}</>}.
            {' '}Cada colaborador guarda su propio líder, rol y fecha final.
          </p>
        </aside>
      )}
      {movingPeople.length > 0 && (
        <aside className="bulk-assignment-data__move-notice" role="note" aria-label="Cambio de proyecto">
          <img src={projectWarningIcon} alt="" aria-hidden="true" />
          <p>
            <strong>
              {movingPeople.length} colaborador{movingPeople.length === 1 ? '' : 'es'} {movingPeople.length === 1 ? 'cambia' : 'cambian'} de proyecto.
            </strong>
            {' '}Una persona está en un solo proyecto: al asignarla, sale del anterior. El cambio queda en la auditoría.
          </p>
        </aside>
      )}

      {assignment.conflicts.length > 0 && !canIdentifyConflicts && (
        <div className="bulk-assignment-data__conflict" role="alert">
          <p>
            El servidor no indicó a qué persona corresponde cada cambio. No se marcaron filas.
            Recarga los registros seleccionados antes de reintentar.
          </p>
          <ul>
            {assignment.conflicts.map((conflict, index) => (
              <li key={`${conflict.updatedAt}-${index}`}>
                Modificado por {conflict.updatedBy} · {formatConflictDate(conflict.updatedAt)}
                {' · '}versión actual {conflict.currentVersion}
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            disabled={assignment.isReloadingConflicts}
            onClick={() => void assignment.reloadConflictMember()}
          >
            {assignment.isReloadingConflicts ? 'Recargando…' : 'Recargar registro'}
          </Button>
        </div>
      )}
      {assignment.conflictReloadError && (
        <p className="bulk-assignment-data__conflict-error" role="alert">{assignment.conflictReloadError}</p>
      )}

      <section className="bulk-assignment-data__common" aria-labelledby="bulk-assignment-common-title">
        <h3 id="bulk-assignment-common-title">
          Valores para todos <span>· opcional</span>
        </h3>

        {loading && <p className="bulk-assignment-data__notice" role="status">Cargando catálogos…</p>}
        {loadError && (
          <div className="bulk-assignment-data__notice bulk-assignment-data__notice--error" role="alert">
            <span>{loadError}</span>
            <Button variant="secondary" onClick={() => void loadCatalogs()}>Reintentar</Button>
          </div>
        )}
        {!loading && !loadError && !leaderOptions.length && (
          <p className="bulk-assignment-data__notice" role="status">No hay líderes NPD disponibles.</p>
        )}

        <div className="bulk-assignment-data__common-fields">
          <SelectControl
            id="bulk-default-leader"
            label="Líder NPD"
            value={selectValue(assignment.defaults.leaderId)}
            choices={leaderOptions}
            disabled={controlsDisabled || !leaderOptions.length}
            error={errorFor(assignment, 'leaderId')}
            placeholder="Sin cambio"
            onChange={(value) => updateDefault('leaderId', value)}
          />
          <SelectControl
            id="bulk-default-role"
            label="Rol en cliente"
            value={selectValue(assignment.defaults.clientRoleId)}
            choices={roleOptions}
            disabled={controlsDisabled}
            error={errorFor(assignment, 'clientRoleId')}
            placeholder="Sin cambio"
            onChange={(value) => updateDefault('clientRoleId', value)}
          />
          <div className="bulk-assignment-data__date-field">
            <DateControl
              id="bulk-default-end-date"
              label="Fecha final"
              value={assignment.defaults.endDate ?? ''}
              disabled={controlsDisabled || Boolean(assignment.defaults.indefinite)}
              error={errorFor(assignment, 'endDate')}
              onChange={(value) => assignment.setDefaults({
                endDate: value || undefined,
                indefinite: value ? false : undefined,
              })}
            />
            <label className="bulk-assignment-data__checkbox" htmlFor="bulk-default-indefinite">
              <input
                id="bulk-default-indefinite"
                type="checkbox"
                checked={assignment.defaults.indefinite === true}
                disabled={controlsDisabled}
                onChange={(event) => assignment.setDefaults({
                  indefinite: event.target.checked ? true : undefined,
                  endDate: event.target.checked ? undefined : assignment.defaults.endDate,
                })}
              />
              <span>Indefinido</span>
            </label>
          </div>
          <SelectControl
            id="bulk-default-equipment"
            label="Equipo / laptop"
            value={selectValue(assignment.defaults.equipmentId)}
            choices={equipmentOptions}
            disabled={controlsDisabled}
            error={errorFor(assignment, 'equipmentId')}
            placeholder="Sin cambio"
            onChange={(value) => updateDefault('equipmentId', value)}
          />
        </div>
        <Button
          className="bulk-assignment-data__apply"
          variant="secondary"
          disabled={assignment.rows.length === 0 || controlsDisabled}
          onClick={assignment.applyDefaultsToAll}
        >
          Aplicar a todos
        </Button>
      </section>

      <section className="bulk-assignment-data__members" aria-labelledby="bulk-assignment-members-title">
        <h3 id="bulk-assignment-members-title" className="sr-only">Por colaborador ({assignment.selectedCount})</h3>
        <div className="bulk-assignment-data__table-wrap">
          <table>
            <colgroup>
              <col style={{ width: '27%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '20%' }} />
              <col style={{ width: '19%' }} />
              <col style={{ width: '14%' }} />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Colaborador</th>
                <th scope="col">Líder NPD <span className="bulk-assignment-data__required">*</span></th>
                <th scope="col">Rol en cliente</th>
                <th scope="col">Fecha final</th>
                <th scope="col">Equipo / laptop</th>
              </tr>
            </thead>
            <tbody>
              {assignment.rows.map((row) => {
                const person = assignment.selectedPeople.find((item) => item.employeeId === row.employeeId)
                const source = person && isMoveToProject(person, project)
                  ? `Sale de ${person.currentClientName ?? 'No especificado'} · ${person.currentProjectName ?? 'Proyecto no especificado'}`
                  : undefined
                const alreadyInProject = person && isAlreadyInProject(person, project)
                const employeeError = assignment.errors.rows[row.employeeId]?.find((error) => error.field === 'employeeId')
                const employeeErrorMessage = alreadyInProject
                  ? 'La persona ya pertenece a este proyecto.'
                  : employeeError?.message
                const canRemoveFromAssignment = alreadyInProject || employeeError?.code === 'ALREADY_IN_PROJECT'
                const conflict = conflictsByEmployeeId.get(row.employeeId)
                const versionError = errorFor(assignment, 'version', row.employeeId)
                return (
                  <tr className={`${conflict ? 'is-conflict' : ''}${source ? ' has-source' : ''}${employeeErrorMessage ? ' has-employee-error' : ''}`.trim() || undefined} key={row.employeeId}>
                    <th scope="row">
                      <strong>{row.name}</strong>
                      <small>#{row.employeeNumber}</small>
                      {employeeErrorMessage && (
                        <small className="bulk-assignment-data__field-error" role="alert">
                          {employeeErrorMessage}
                        </small>
                      )}
                      {canRemoveFromAssignment && (
                        <Button
                          variant="ghost"
                          className="bulk-assignment-data__row-remove"
                          aria-label={`Quitar a ${row.name} de la selección`}
                          onClick={() => assignment.removeAssignmentPerson(row.employeeId)}
                        >
                          Quitar de la selección
                        </Button>
                      )}
                      {row.version === undefined && (
                        <small className="bulk-assignment-data__field-error" role="alert">
                          {versionError ?? 'Falta la versión del recurso. Recarga el roster antes de asignarlo.'}
                        </small>
                      )}
                      {source && (
                        <small className="bulk-assignment-data__source">
                          <img src={previousProjectIcon} alt="" aria-hidden="true" />
                          {source}
                        </small>
                      )}
                      {conflict && (
                        <>
                          <small className="bulk-assignment-data__conflict-detail">
                            Modificado por {conflict.updatedBy} · {formatConflictDate(conflict.updatedAt)}
                            {' · '}versión actual {conflict.currentVersion}
                          </small>
                          <Button
                            variant="secondary"
                            aria-label={`Recargar registro de ${row.name}`}
                            disabled={assignment.isReloadingConflicts}
                            onClick={() => void assignment.reloadConflictMember(row.employeeId)}
                          >
                            {assignment.isReloadingConflicts ? 'Recargando…' : 'Recargar registro'}
                          </Button>
                        </>
                      )}
                    </th>
                    <td>
                      <SelectControl
                        id={`bulk-row-${row.employeeId}-leader`}
                        label={`Líder NPD para ${row.name}`}
                        visuallyHiddenLabel
                        value={selectValue(row.leaderId)}
                        choices={leaderOptions}
                        disabled={controlsDisabled || !leaderOptions.length}
                        error={errorFor(assignment, 'leaderId', row.employeeId)}
                        onChange={(value) => updateRowValue(row, 'leaderId', value)}
                      />
                    </td>
                    <td>
                      <SelectControl
                        id={`bulk-row-${row.employeeId}-role`}
                        label={`Rol en cliente para ${row.name}`}
                        visuallyHiddenLabel
                        value={selectValue(row.clientRoleId)}
                        choices={roleOptions}
                        disabled={controlsDisabled}
                        error={errorFor(assignment, 'clientRoleId', row.employeeId)}
                        onChange={(value) => updateRowValue(row, 'clientRoleId', value)}
                      />
                    </td>
                    <td>
                      <div className="bulk-assignment-data__row-date">
                        <DateControl
                          id={`bulk-row-${row.employeeId}-end-date`}
                          label={`Fecha fin para ${row.name}`}
                          visuallyHiddenLabel
                          value={row.endDate ?? ''}
                          disabled={controlsDisabled || Boolean(row.indefinite)}
                          error={errorFor(assignment, 'endDate', row.employeeId)}
                          onChange={(value) => assignment.updateRow(row.employeeId, {
                            endDate: value || undefined,
                            indefinite: value ? false : undefined,
                          })}
                        />
                        <label className="bulk-assignment-data__checkbox bulk-assignment-data__checkbox--row" htmlFor={`bulk-row-${row.employeeId}-indefinite`}>
                          <input
                            id={`bulk-row-${row.employeeId}-indefinite`}
                            type="checkbox"
                            aria-label={`Indefinido para ${row.name}`}
                            checked={row.indefinite === true}
                            disabled={controlsDisabled}
                            onChange={(event) => assignment.updateRow(row.employeeId, {
                              indefinite: event.target.checked ? true : undefined,
                              endDate: event.target.checked ? undefined : row.endDate,
                            })}
                          />
                          <span className="sr-only">Indefinido para {row.name}</span>
                        </label>
                      </div>
                    </td>
                    <td>
                      <SelectControl
                        id={`bulk-row-${row.employeeId}-equipment`}
                        label={`Equipo / laptop para ${row.name}`}
                        visuallyHiddenLabel
                        value={selectValue(row.equipmentId)}
                        choices={equipmentOptions}
                        disabled={controlsDisabled}
                        error={errorFor(assignment, 'equipmentId', row.employeeId)}
                        onChange={(value) => updateRowValue(row, 'equipmentId', value)}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
    </section>
  )
}
