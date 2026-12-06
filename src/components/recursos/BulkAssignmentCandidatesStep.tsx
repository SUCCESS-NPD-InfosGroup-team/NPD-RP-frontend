import { useEffect, useMemo, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { bulkAssignmentApi } from '../../services/bulkAssignment.api'
import type { BulkAssignmentCandidate, BulkAssignmentCandidatesResponse } from '../../services/bulkAssignment.types'
import {
  type BulkAssignProject,
  type BulkAssignResource,
  useBulkAssign,
} from '../../hooks/useBulkAssign'
import { Paginador } from '../ui/Paginador'

const PAGE_SIZE = 25
type AssignmentController = ReturnType<typeof useBulkAssign>

interface BulkAssignmentCandidatesStepProps {
  project: BulkAssignProject
  assignment: AssignmentController
}

interface CandidateGroup {
  key: string
  label: string
  candidates: BulkAssignmentCandidate[]
}

interface CandidateLoadState {
  key: string
  status: 'success' | 'error'
  response?: BulkAssignmentCandidatesResponse
}

function toBulkAssignResource(candidate: BulkAssignmentCandidate): BulkAssignResource {
  return {
    employeeId: candidate.id,
    employeeNumber: candidate.employeeNumber,
    name: candidate.name,
    statusCode: candidate.status.code,
    version: candidate.version,
    clientRoleName: candidate.clientRole,
    currentClientName: candidate.client?.name ?? null,
    currentProjectName: candidate.project?.name ?? null,
    currentProjectId: candidate.project?.id ?? null,
  }
}

function candidateGroups(candidates: BulkAssignmentCandidate[]): CandidateGroup[] {
  const groups: CandidateGroup[] = []
  for (const candidate of candidates) {
    const key = candidate.project
      ? `project-${candidate.project.id}`
      : 'without-project'
    const label = candidate.project
      ? `${candidate.client?.name ?? 'Cliente no especificado'} · ${candidate.project.name}`
      : 'Sin proyecto'
    const lastGroup = groups.at(-1)
    if (lastGroup?.key === key) {
      lastGroup.candidates.push(candidate)
    } else {
      groups.push({ key, label, candidates: [candidate] })
    }
  }
  return groups
}

function isAlreadyAssigned(candidate: BulkAssignmentCandidate, projectId: number): boolean {
  return candidate.project?.id === projectId
}

export function BulkAssignmentCandidatesStep({
  project,
  assignment,
}: Readonly<BulkAssignmentCandidatesStepProps>) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [loadState, setLoadState] = useState<CandidateLoadState>()
  const [retry, setRetry] = useState(0)
  const requestSequence = useRef(0)
  const requestKey = `${project.id}:${search.trim()}:${page}:${retry}`
  const response = loadState?.key === requestKey ? loadState.response : undefined
  const loading = loadState?.key !== requestKey
  const error = loadState?.key === requestKey && loadState.status === 'error'

  useEffect(() => {
    const controller = new AbortController()
    const requestId = ++requestSequence.current
    let active = true

    void bulkAssignmentApi.getCandidates(project.id, {
      q: search.trim() || undefined,
      page,
      size: PAGE_SIZE,
      signal: controller.signal,
    }).then((result) => {
      if (active && requestId === requestSequence.current) {
        setLoadState({ key: requestKey, status: 'success', response: result })
      }
    }).catch(() => {
      if (active && !controller.signal.aborted && requestId === requestSequence.current) {
        setLoadState({ key: requestKey, status: 'error' })
      }
    })

    return () => {
      active = false
      controller.abort()
    }
  }, [page, project.id, requestKey, retry, search])

  const groups = useMemo(
    () => candidateGroups(response?.items ?? []),
    [response],
  )
  const selectedIds = useMemo(
    () => new Set(assignment.selectedPeople.map((person) => person.employeeId)),
    [assignment.selectedPeople],
  )
  const total = response?.page.totalElements ?? 0
  const start = total === 0 ? 0 : page * PAGE_SIZE + 1
  const end = Math.min((page + 1) * PAGE_SIZE, total)
  const range = `${start}–${end} de ${total}`

  return (
    <section className="bulk-assignment-candidates" aria-label="Seleccionar colaboradores">
      <div className="bulk-assignment-candidates__project" role="note">
        <strong>Proyecto:</strong> {project.client.name} · {project.name}
        <span>Selecciona colaboradores para agregar o mover a este proyecto.</span>
      </div>

      <div className="bulk-assignment-candidates__selection">
        <strong>Seleccionados ({assignment.selectedCount})</strong>
        {assignment.selectedPeople.map((person) => (
          <span className="bulk-assignment-panel__person-chip" key={person.employeeId}>
            {person.name}
            <button
              type="button"
              aria-label={`Quitar a ${person.name} de la selección`}
              onClick={() => assignment.removeSelectedPeople([person.employeeId])}
            >
              ×
            </button>
          </span>
        ))}
      </div>

      <label className="bulk-assignment-panel__search bulk-assignment-candidates__search">
        <Search aria-hidden="true" />
        <span className="sr-only">Buscar colaboradores</span>
        <input
          type="search"
          placeholder="Nombre o N.º de empleado"
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value)
            setPage(0)
          }}
        />
      </label>

      {assignment.selectionError && (
        <p className="bulk-assignment-panel__error-text" role="alert">{assignment.selectionError}</p>
      )}
      {loading && <p className="bulk-assignment-panel__loading" role="status">Cargando colaboradores…</p>}
      {error && (
        <div className="bulk-assignment-panel__error" role="alert">
          <span>No se pudieron cargar los candidatos. Intenta de nuevo.</span>
          <button type="button" className="bulk-assignment-candidates__retry" onClick={() => setRetry((value) => value + 1)}>
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && response?.items.length === 0 && (
        <p className="bulk-assignment-panel__empty">
          {search.trim() ? 'No hay colaboradores que coincidan con la búsqueda.' : 'No hay colaboradores disponibles para agregar.'}
        </p>
      )}

      {!loading && !error && Boolean(response?.items.length) && (
        <>
          <div className="bulk-assignment-candidates__table-wrap">
            {groups.map((group, index) => (
              <section className="bulk-assignment-candidates__group" key={`${group.key}-${index}`}>
                <h3>{group.label}</h3>
                <table>
                  <thead>
                    <tr>
                      <th scope="col"><span className="sr-only">Seleccionar</span></th>
                      <th scope="col">COLABORADOR</th>
                      <th scope="col">PROYECTO ACTUAL</th>
                      <th scope="col">ESTADO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.candidates.map((candidate) => {
                      const alreadyAssigned = isAlreadyAssigned(candidate, project.id)
                      const isTerminated = candidate.status.code.toUpperCase() === 'BAJA'
                      const checked = selectedIds.has(candidate.id)
                      const currentProject = candidate.project
                        ? `${candidate.client?.name ?? 'Cliente no especificado'} · ${candidate.project.name}`
                        : 'Sin proyecto'
                      return (
                        <tr key={candidate.id} className={checked ? 'is-selected' : undefined}>
                          <td>
                            <input
                              type="checkbox"
                              aria-label={`Seleccionar a ${candidate.name}`}
                              checked={checked}
                              disabled={isTerminated || alreadyAssigned}
                              onChange={(event) => {
                                if (event.currentTarget.checked) assignment.togglePerson(toBulkAssignResource(candidate))
                                else assignment.removeSelectedPeople([candidate.id])
                              }}
                            />
                          </td>
                          <th scope="row">
                            <strong>{candidate.name}</strong>
                            <small>#{candidate.employeeNumber} · Nivel {candidate.level}</small>
                            {alreadyAssigned && <small className="bulk-assignment-candidates__disabled-note">Ya pertenece a este proyecto.</small>}
                            {isTerminated && <small className="bulk-assignment-candidates__disabled-note">No se puede seleccionar: está en Baja.</small>}
                          </th>
                          <td>{currentProject}</td>
                          <td>{candidate.status.label}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </section>
            ))}
          </div>
          {response && response.page.totalPages > 1 && (
            <Paginador
              range={range}
              page={page + 1}
              totalPages={response.page.totalPages}
              onPageChange={(nextPage) => setPage(nextPage - 1)}
              className="bulk-assignment-candidates__pagination"
            />
          )}
        </>
      )}
    </section>
  )
}
