import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Search, X } from 'lucide-react'
import { getProjectsApi } from '../../services/projects'
import type { Client, ClientProject, Project } from '../../services/projects.types'
import type { BulkAssignmentResponse } from '../../services/bulkAssignment.types'
import { formatShortDate } from '../../utils/dates'
import { isAlreadyInProject, useBulkAssign, type BulkAssignProject } from '../../hooks/useBulkAssign'
import { isMoveToProject } from './bulkAssignmentView'
import { BulkAssignmentDataStep } from './BulkAssignmentDataStep'
import { BulkAssignmentCandidatesStep } from './BulkAssignmentCandidatesStep'
import { NewProjectModal } from '../proyectos/NewProjectModal'
import { Button } from '../ui/Button'
import panelCloseIcon from '../../assets/bulk-assignment/step2-panel-close.svg'
import assignmentCheckIcon from '../../assets/bulk-assignment/step2-check.svg'
import './BulkAssignmentPanel.css'

type BulkAssignmentController = ReturnType<typeof useBulkAssign>

interface BulkAssignmentPanelProps {
  open: boolean
  assignment: BulkAssignmentController
  fixedProject?: BulkAssignProject
  onClose: () => void
  onAssigned?: (result: BulkAssignmentResponse) => void
}

interface ProjectGroup {
  client: Client
  projects: ClientProject[]
}

export function BulkAssignmentPanel({
  open,
  assignment,
  fixedProject,
  onClose,
  onAssigned,
}: Readonly<BulkAssignmentPanelProps>) {
  const clearSelection = assignment.clearSelection
  const [clients, setClients] = useState<Client[]>([])
  const [projectsByClient, setProjectsByClient] = useState<Map<string, ClientProject[]>>(() => new Map())
  const [loadingProjects, setLoadingProjects] = useState(false)
  const [projectsError, setProjectsError] = useState('')
  const [projectSearch, setProjectSearch] = useState('')
  const [selectedProject, setSelectedProject] = useState<BulkAssignProject | null>(null)
  const [projectSelectionError, setProjectSelectionError] = useState('')
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const createProjectButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const clientsCache = useRef<Client[] | null>(null)
  const projectCache = useRef(new Map<string, ClientProject[]>())
  const loadingRef = useRef(false)
  const newProjectOpenRef = useRef(newProjectOpen)

  const closePanel = useCallback(() => {
    if (fixedProject) {
      clearSelection()
    }
    onClose()
  }, [clearSelection, fixedProject, onClose])

  useEffect(() => {
    newProjectOpenRef.current = newProjectOpen
  }, [newProjectOpen])

  const loadProjects = useCallback(async () => {
    if (loadingRef.current) return
    loadingRef.current = true
    setLoadingProjects(true)
    setProjectsError('')
    try {
      const api = await getProjectsApi()
      let availableClients = clientsCache.current
      if (availableClients === null) {
        availableClients = await api.listClients()
        clientsCache.current = availableClients
        setClients(availableClients)
      }

      const uncachedClients = availableClients.filter((client) => !projectCache.current.has(client.id))
      await Promise.all(uncachedClients.map(async (client) => {
        const projects = await api.listClientProjects(client.id)
        projectCache.current.set(client.id, projects)
        setProjectsByClient(new Map(projectCache.current))
      }))
    } catch {
      setProjectsError('No se pudieron cargar los proyectos. Intenta de nuevo.')
    } finally {
      loadingRef.current = false
      setLoadingProjects(false)
    }
  }, [])

  useEffect(() => {
    if (open && !fixedProject && assignment.step === 'project' && clientsCache.current === null) {
      void loadProjects()
    }
  }, [assignment.step, fixedProject, loadProjects, open])

  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    closeButtonRef.current?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (newProjectOpenRef.current || !dialogRef.current) return
      if (event.key === 'Escape') {
        event.preventDefault()
        closePanel()
        return
      }
      if (event.key !== 'Tab') return

      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ))
      if (!focusable.length) {
        event.preventDefault()
        dialogRef.current.focus()
        return
      }
      const first = focusable[0]
      const last = focusable.at(-1)
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocus?.focus()
    }
  }, [closePanel, open])

  const groups = useMemo<ProjectGroup[]>(() => clients.map((client) => ({
    client,
    projects: (projectsByClient.get(client.id) ?? []).filter((project) => {
      const query = projectSearch.trim().toLocaleLowerCase()
      return !query || `${client.name} ${project.name}`.toLocaleLowerCase().includes(query)
    }),
  })).filter((group) => group.projects.length > 0), [clients, projectSearch, projectsByClient])
  const hasProjects = clients.some((client) => (projectsByClient.get(client.id)?.length ?? 0) > 0)

  function chooseProject(client: Client, project: ClientProject): void {
    const id = Number(project.id)
    const clientId = Number(client.id)
    if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(clientId) || clientId <= 0) {
      setProjectSelectionError('El proyecto no tiene un identificador válido. Recarga la lista e inténtalo de nuevo.')
      return
    }
    setSelectedProject({
      id,
      name: project.name,
      client: { id: clientId, name: client.name },
      teamSize: project.teamSize,
      contractEndDate: project.contractEndDate,
    })
    setProjectSelectionError('')
  }

  function handleCreated(project: Project): void {
    const projectId = Number(project.id)
    const clientId = Number(project.client.id)
    if (!Number.isSafeInteger(projectId) || projectId <= 0 || !Number.isSafeInteger(clientId) || clientId <= 0) {
      setProjectSelectionError('El proyecto creado no tiene un identificador válido.')
      return
    }

    const client: Client = { ...project.client, active: true }
    const nextClients = clientsCache.current ?? clients
    if (!nextClients.some((item) => item.id === client.id)) {
      const updatedClients = [...nextClients, client]
      if (clientsCache.current !== null) clientsCache.current = updatedClients
      setClients(updatedClients)
    }
    const clientProjects = projectCache.current.get(client.id) ?? []
    const nextProjects = clientProjects.some((item) => item.id === project.id)
      ? clientProjects
      : [...clientProjects, {
        id: project.id,
        name: project.name,
        teamSize: project.teamSize,
        contractEndDate: project.contractEnd,
      }]
    projectCache.current.set(client.id, nextProjects)
    setProjectsByClient(new Map(projectCache.current))
    setProjectSearch('')
    setNewProjectOpen(false)
  }

  function continueToAssignment(): void {
    const project = fixedProject ?? selectedProject
    if (!project) {
      setProjectSelectionError('Elige un proyecto para continuar.')
      return
    }
    assignment.chooseProject(project, fixedProject?.contractEndDate)
  }

  async function handleAssign(): Promise<void> {
    const result = await assignment.submit()
    if (!result) return
    onAssigned?.(result)
    closePanel()
  }

  function hasAlreadyInProjectError(employeeId: number, projectId: number | undefined): boolean {
    if (projectId === undefined || assignment.project?.id !== projectId) return false
    return (assignment.errors.rows[employeeId] ?? []).some((error) =>
      error.field === 'employeeId' && error.code === 'ALREADY_IN_PROJECT')
  }

  if (!open) return null

  const isFixedProjectMode = fixedProject !== undefined
  const isProjectStep = assignment.step === 'project' && !isFixedProjectMode
  const isCandidateStep = assignment.step === 'project' && isFixedProjectMode
  const visibleProjectCount = groups.reduce((count, group) => count + group.projects.length, 0)
  const targetProject = isProjectStep ? selectedProject : fixedProject ?? assignment.project
  const alreadyAssignedIds = new Set(assignment.selectedPeople
    .filter((person) => isAlreadyInProject(person, targetProject)
      || hasAlreadyInProjectError(person.employeeId, targetProject?.id))
    .map((person) => person.employeeId))
  const assignmentCount = assignment.selectedCount - alreadyAssignedIds.size
  const allSelectedAlreadyAssigned = assignment.selectedCount > 0
    && alreadyAssignedIds.size === assignment.selectedCount
  const movedCount = assignment.selectedPeople.filter((person) => isMoveToProject(person, assignment.project)).length

  return (
    <div className="bulk-assignment-panel__layer">
      <button
        className="bulk-assignment-panel__backdrop"
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        aria-label="Cerrar asignación"
        onClick={closePanel}
      />
      <dialog
        ref={dialogRef}
        className="bulk-assignment-panel bulk-assignment-panel--right-720"
        open
        aria-modal="true"
        aria-labelledby="bulk-assignment-title"
        tabIndex={-1}
      >
        <header className="bulk-assignment-panel__header">
          <div>
            <h2 id="bulk-assignment-title">{isFixedProjectMode ? 'Agregar colaboradores' : 'Asignar a proyecto'}</h2>
            <ol className="bulk-assignment-panel__steps" aria-label="Pasos de la asignación">
              <li aria-current={isProjectStep || isCandidateStep ? 'step' : undefined} className={isProjectStep || isCandidateStep ? 'is-current' : ''}>
                {isFixedProjectMode ? '1 · Colaboradores' : '1 · Proyecto'}
              </li>
              <li
                aria-current={assignment.step === 'assignment' ? 'step' : undefined}
                className={assignment.step === 'assignment' ? 'is-current' : ''}
              >
                2 · Datos de la asignación
              </li>
            </ol>
          </div>
          <button
            ref={closeButtonRef}
            className="bulk-assignment-panel__close"
            type="button"
            aria-label="Cerrar asignación"
            onClick={closePanel}
          >
            <img src={panelCloseIcon} alt="" aria-hidden="true" />
          </button>
        </header>

        <main className="bulk-assignment-panel__body">
          {isCandidateStep && fixedProject ? (
            <BulkAssignmentCandidatesStep project={fixedProject} assignment={assignment} />
          ) : isProjectStep ? (
            <>
              <div className="bulk-assignment-panel__people">
                <strong>Colaboradores ({assignment.selectedCount})</strong>
                {assignment.selectedPeople.map((person) => (
                  <span className="bulk-assignment-panel__person-chip" key={person.employeeId}>
                    {person.name}
                    <button
                      type="button"
                      aria-label={`Quitar a ${person.name} de la selección`}
                      onClick={() => assignment.removeSelectedPeople([person.employeeId])}
                    >
                      <X aria-hidden="true" size={12} />
                    </button>
                  </span>
                ))}
              </div>

              <div className="bulk-assignment-panel__project-toolbar">
                <label className="bulk-assignment-panel__search">
                  <Search aria-hidden="true" />
                  <span className="sr-only">Buscar proyecto</span>
                  <input
                    type="search"
                    placeholder="Cliente o proyecto"
                    value={projectSearch}
                    onChange={(event) => setProjectSearch(event.target.value)}
                  />
                </label>
                <Button
                  ref={createProjectButtonRef}
                  variant="secondary"
                  onClick={() => setNewProjectOpen(true)}
                >
                  + Crear proyecto
                </Button>
              </div>

              {loadingProjects && (
                <p className="bulk-assignment-panel__loading" role="status">Cargando proyectos…</p>
              )}
              {projectsError && (
                <div className="bulk-assignment-panel__error" role="alert">
                  <span>{projectsError}</span>
                  <Button variant="secondary" onClick={() => void loadProjects()}>Reintentar</Button>
                </div>
              )}
              {projectSelectionError && <p className="bulk-assignment-panel__error-text" role="alert">{projectSelectionError}</p>}

              {!loadingProjects && !projectsError && !hasProjects && (
                <p className="bulk-assignment-panel__empty">
                  {clients.length ? 'No hay proyectos activos disponibles.' : 'No hay clientes activos disponibles.'}
                </p>
              )}
              {!loadingProjects && hasProjects && visibleProjectCount === 0 && (
                <p className="bulk-assignment-panel__empty">No hay proyectos que coincidan con la búsqueda.</p>
              )}

              <div className="bulk-assignment-panel__project-list" aria-label="Proyectos disponibles">
                {groups.map(({ client, projects }) => (
                  <section className="bulk-assignment-panel__project-group" key={client.id}>
                    <h3>{client.name}</h3>
                    {projects.map((project) => {
                      const projectId = Number(project.id)
                      const selected = selectedProject?.id === projectId
                      const projectTarget: BulkAssignProject = {
                        id: projectId,
                        name: project.name,
                        client: { id: Number(client.id), name: client.name },
                        teamSize: project.teamSize,
                        contractEndDate: project.contractEndDate,
                      }
                      const allPeopleAlreadyAssigned = assignment.selectedCount > 0
                        && assignment.selectedPeople.every((person) => isAlreadyInProject(person, projectTarget)
                          || hasAlreadyInProjectError(person.employeeId, projectTarget.id))
                      return (
                        <label
                          className={[
                            'bulk-assignment-panel__project-option',
                            selected ? 'is-selected' : '',
                            allPeopleAlreadyAssigned ? 'is-unavailable' : '',
                          ].filter(Boolean).join(' ')}
                          key={project.id}
                        >
                          <input
                            type="radio"
                            name="bulk-assignment-project"
                            value={project.id}
                            checked={selected}
                            disabled={allPeopleAlreadyAssigned}
                            onChange={() => chooseProject(client, project)}
                          />
                          <span>
                            <strong>{project.name}</strong>
                            <small>
                              {project.teamSize} colaboradores
                              {' · '}
                              {project.contractEndDate
                                ? `fin de contrato ${formatShortDate(project.contractEndDate, true)}`
                                : 'sin fecha de fin de contrato'}
                            </small>
                          </span>
                        </label>
                      )
                    })}
                  </section>
                ))}
              </div>
            </>
          ) : (
            <>
              {assignment.submitError && (
                <div className="bulk-assignment-panel__error" role="alert" aria-live="assertive">
                  <div>
                    <p>{assignment.submitError.message}</p>
                    {assignment.errors.request.map((error, index) => (
                      <p key={`${error.field}-${error.code}-${index}`}>{error.message}</p>
                    ))}
                  </div>
                  {(assignment.submitError.status === undefined || assignment.submitError.status >= 500) && (
                    <Button
                      variant="secondary"
                      disabled={assignment.isSubmitting}
                      onClick={() => void handleAssign()}
                    >
                      Reintentar
                    </Button>
                  )}
                </div>
              )}
              <BulkAssignmentDataStep assignment={assignment} />
            </>
          )}
        </main>

        <footer className="bulk-assignment-panel__footer">
          <p aria-live="polite">
            {isCandidateStep
              ? `${assignment.selectedCount} seleccionados`
              : isProjectStep
              ? (selectedProject
                ? `${assignmentCount} a ${selectedProject.name}`
                : `Elige un proyecto para ${assignment.selectedCount} colaborador${assignment.selectedCount === 1 ? '' : 'es'}`)
              : (
                <>
                  <strong>{assignmentCount}</strong> a {assignment.project?.name ?? ''} ·{' '}
                  <strong>{movedCount}</strong> {movedCount === 1 ? 'cambia de proyecto' : 'cambian de proyecto'}
                </>
              )}
          </p>
          {isProjectStep || isCandidateStep ? (
            <div className="bulk-assignment-panel__footer-actions">
              <Button variant="secondary" onClick={closePanel}>Cancelar</Button>
              <Button
                icon={<ArrowRight aria-hidden="true" />}
                onClick={continueToAssignment}
                disabled={(isProjectStep && !selectedProject)
                  || assignment.selectedCount === 0
                  || (isProjectStep && allSelectedAlreadyAssigned)}
              >
                {isCandidateStep ? 'Continuar' : 'Siguiente'}
              </Button>
            </div>
          ) : (
            <div className="bulk-assignment-panel__footer-actions">
              <Button
                variant="secondary"
                onClick={assignment.backToProjectStep}
              >
                Atrás
              </Button>
              <Button
                icon={<img src={assignmentCheckIcon} alt="" aria-hidden="true" />}
                disabled={assignment.isSubmitting || assignmentCount === 0 || alreadyAssignedIds.size > 0}
                onClick={() => void handleAssign()}
              >
                {assignment.isSubmitting ? 'Asignando…' : `Asignar ${assignmentCount}`}
              </Button>
            </div>
          )}
        </footer>
      </dialog>

      <NewProjectModal
        open={newProjectOpen}
        clients={clients}
        onCreated={handleCreated}
        onClose={() => {
          setNewProjectOpen(false)
          createProjectButtonRef.current?.focus()
        }}
      />
    </div>
  )
}
