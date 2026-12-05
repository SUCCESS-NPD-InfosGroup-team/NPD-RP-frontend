import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { AlertIcon, FolderIcon, PlusIcon } from '../icons'
import { NewProjectModal } from '../proyectos/NewProjectModal'
import { ExistingResourceModal } from './ExistingResourceModal'
import { ProjectPickerDrawer } from './ProjectPickerDrawer'
import { getProjectsApi } from '../../services/projects'
import { getResourcesApi } from '../../services/resources'
import { Chip } from '../ui/Chip'
import { ApiRequestError, type Client, type Project, type ProjectOption } from '../../services/projects.types'
import type { Catalogs, CatalogItem, ResourceResponse, StatusOption } from '../../services/resources.types'
import { formatDateInput, fromIsoDate, toIsoDate, todayIso } from '../../utils/dates'
import {
  apiFieldErrors,
  EMPTY_RESOURCE_FORM,
  FIELD_LABELS,
  fieldId,
  fieldsToFixErrors,
  formerLeaderErrors,
  fromResourceResponse,
  orderedErrorFields,
  PROBATION_DAYS,
  previewSituation,
  probationInfo,
  projectChoiceFromResource,
  toResourceRequest,
  validateResourceForm,
  withProjectChoice,
  type FieldErrors,
  type ResourceFormValues,
} from './resourceForm'
import { leaderCollaboratorsPath, NO_PROJECT, projectSummaryDetail, projectTitle, toProjectOption, type ProjectChoice } from './registerProject'
import { RosterPreview } from './RosterPreview'
import './RegisterResourcePage.css'

interface RegisterResourceFormProps {
  canCreateProjects: boolean
  /** With an id the form edits that resource (HU-02): GET to prefill and PUT to save */
  resourceId?: number | string
  /** Registering (SCRUM-84): the project chosen in step 1, shown fixed. */
  projectChoice?: ProjectChoice
  /** «Cambiar proyecto» / «Elegir proyecto»: back to step 1 without losing what was typed */
  onChangeProject?: () => void
  /** A project made with «Crear proyecto» while registering becomes the chosen one */
  onProjectChoice?: (choice: ProjectChoice) => void
  /** Notifies parent page when the record is fetched in edit mode (for CA-09 breadcrumb/context) */
  onRecordLoaded?: (resource: ResourceResponse) => void
  /** Called with the saved record, after registering or editing it */
  onSaved: (resource: ResourceResponse) => void
  onCancel: () => void
}

type FormMode = 'create' | 'edit'

/** API path whose error is cleared when the form value changes */
const ERROR_PATH: Partial<Record<keyof ResourceFormValues, string>> = {
  terminationDate: 'termination.date',
  terminationReasonId: 'termination.reasonId',
  clientId: 'assignment.clientId',
  projectId: 'assignment.projectId',
  leaderId: 'assignment.leaderId',
  clientRoleId: 'assignment.clientRoleId',
  equipmentId: 'assignment.equipmentId',
  endDate: 'assignment.endDate',
  indefinite: 'assignment.endDate',
  clientContactEmail: 'assignment.clientContactEmail',
}

const MONTH_NAMES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const DEFAULT_STATUSES: StatusOption[] = [
  { code: 'ACTIVO', label: 'Activo' },
  { code: 'LICENCIA', label: 'Licencia' },
  { code: 'BAJA', label: 'Baja' },
]

function toOptions(items: readonly CatalogItem[] | undefined, placeholder: string) {
  return [{ value: '', label: placeholder }, ...(items ?? []).map((item) => ({ value: String(item.id), label: item.name }))]
}

const SAVE_FAILED = 'No se pudo guardar el registro y no se guardó nada. Intenta de nuevo.'

interface ApiErrorOutcome {
  errors?: FieldErrors
  duplicate?: { id: number; name: string }
  generalError?: string
  /** Someone saved the record after it was read: the form must be reloaded (HU-02 CA-04) */
  stale?: boolean
}

function staleMessage(updatedBy: string | undefined): string {
  const who = updatedBy ? `${updatedBy} lo guardó` : 'Otra persona lo guardó'
  return `${who} después de que lo abriste. Recarga el registro para ver sus cambios; los tuyos no se guardaron.`
}

/** The id of an existing resource as the API reports it, only when it is a real id (a positive integer) */
function validResourceId(id: unknown): number | undefined {
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? id : undefined
}

function duplicateOf(id: number | undefined, name: string | undefined) {
  const validId = validResourceId(id)
  return validId === undefined ? undefined : { id: validId, name: name ?? '' }
}

/** Translates a failed save into field errors, the duplicate link or a general message */
function describeApiError(cause: unknown, mode: FormMode): ApiErrorOutcome {
  if (!(cause instanceof ApiRequestError)) return { generalError: SAVE_FAILED }
  if (cause.code === 'CONCURRENT_MODIFICATION') return { generalError: staleMessage(cause.updatedBy), stale: true }
  if (cause.code === 'EMPLOYEE_NUMBER_TAKEN') {
    return {
      errors: { employeeNumber: cause.detail },
      duplicate: duplicateOf(cause.existingResourceId, cause.existingResourceName),
    }
  }
  if (cause.status === 400 && cause.errors?.length) {
    // A taken employee number can also arrive inside a 400 together with other errors
    const taken = cause.errors.find((error) => error.code === 'EMPLOYEE_NUMBER_TAKEN')
    return {
      errors: apiFieldErrors(cause.errors),
      duplicate: duplicateOf(taken?.existingResourceId, taken?.existingResourceName),
    }
  }
  if (cause.status === 403) {
    const action = mode === 'edit' ? 'editar' : 'registrar'
    return { generalError: `Tu perfil no tiene permiso para ${action} recursos.` }
  }
  // 400 INVALID_REQUEST and 503 SERVICE_UNAVAILABLE bring a detail ready to show; nothing was saved
  const detailReady = cause.status === 400 || cause.status === 503
  return { generalError: detailReady ? cause.detail : SAVE_FAILED }
}

/** Problems that only say the person is already registered: the same N° and, often, the same email */
const ALREADY_REGISTERED = new Set(['EMPLOYEE_NUMBER_TAKEN', 'EMAIL_TAKEN'])

/**
 * Id of the collaborator who already has the employee number, when that is all that stops the
 * registration: a 409, or a 400 whose only errors are that N° and that email. With other errors
 * there is still something to fix in the form, so there is nothing to assign yet.
 */
function existingResourceOf(cause: unknown): number | undefined {
  if (!(cause instanceof ApiRequestError)) return undefined
  if (cause.code === 'EMPLOYEE_NUMBER_TAKEN') return validResourceId(cause.existingResourceId)
  if (cause.status !== 400 || !cause.errors?.length) return undefined
  if (!cause.errors.every((error) => ALREADY_REGISTERED.has(error.code))) return undefined
  return validResourceId(cause.errors.find((error) => error.code === 'EMPLOYEE_NUMBER_TAKEN')?.existingResourceId)
}

function probationText(probation: { endDate?: string; vacationMonth?: number }): string {
  if (probation.endDate && probation.vacationMonth) {
    return `Día ${PROBATION_DAYS} calculado desde el inicio de contrato: ${fromIsoDate(probation.endDate)}. El mes de vacaciones (${MONTH_NAMES[probation.vacationMonth - 1]}) también sale de esta fecha.`
  }
  return `Se calcula con la fecha de inicio de contrato: día ${PROBATION_DAYS}. Puedes marcarlo o desmarcarlo después.`
}

export function ErrorSummary({
  errorFields,
  generalError,
  summaryRef,
  onReload,
}: Readonly<{ errorFields: string[]; generalError: string; summaryRef: RefObject<HTMLDivElement | null>; onReload?: () => void }>) {
  let detail: ReactNode = generalError
  if (errorFields.length > 0) {
    const intro = errorFields.length === 1 ? 'Corrige el campo marcado: ' : `Corrige los ${errorFields.length} campos marcados: `
    detail = (
      <>
        {intro}
        {errorFields.map((path, index) => (
          <span key={path}>
            {index > 0 && listSeparator(index, errorFields.length)}
            <a
              href={`#${fieldId(path)}`}
              onClick={(event) => {
                event.preventDefault()
                document.getElementById(fieldId(path))?.focus()
              }}
            >
              {FIELD_LABELS[path] ?? path}
            </a>
          </span>
        ))}
        .
      </>
    )
  }
  return (
    <div className="resource-form__summary" role="alert" tabIndex={-1} ref={summaryRef}>
      <AlertIcon />
      <p>
        <strong>No se guardó el registro.</strong>{' '}
        {detail}
      </p>
      {onReload && <Button variant="secondary" onClick={onReload}>Recargar registro</Button>}
    </div>
  )
}

function submitLabel(editing: boolean, saving: boolean): string {
  if (editing) return saving ? 'Guardando…' : 'Guardar cambios'
  return saving ? 'Registrando…' : 'Registrar recurso'
}

function listSeparator(index: number, total: number): string {
  return index === total - 1 ? ' y ' : ', '
}

type FieldPropsOf = (path: string) => { id: string; state: 'error' | 'default'; error: string | undefined }
type UpdateValue = <K extends keyof ResourceFormValues>(key: K, value: ResourceFormValues[K]) => void

interface AssignmentFieldsProps {
  values: ResourceFormValues
  update: UpdateValue
  fieldProps: FieldPropsOf
  catalogs: Catalogs | undefined
}

/** Líder, rol, equipo, fecha final y contacto: what belongs to this person in the project */
function AssignmentFields({ values, update, fieldProps, catalogs }: Readonly<AssignmentFieldsProps>) {
  return (
    <>
      <Field {...fieldProps('assignment.leaderId')} label="Líder NPD *" type="select" value={values.leaderId} onChange={(event) => update('leaderId', event.target.value)} options={toOptions(catalogs?.npdLeads, 'Selecciona un líder')} />
      <Field {...fieldProps('assignment.clientRoleId')} label="Rol actual en cliente" type="select" value={values.clientRoleId} onChange={(event) => update('clientRoleId', event.target.value)} options={toOptions(catalogs?.clientRoles, 'Sin rol definido')} />
      <Field {...fieldProps('assignment.equipmentId')} label="Equipo / laptop" type="select" value={values.equipmentId} onChange={(event) => update('equipmentId', event.target.value)} options={toOptions(catalogs?.equipment, 'Sin equipo definido')} />
      <div>
        <Field {...fieldProps('assignment.endDate')} label={values.indefinite ? 'Fecha final' : 'Fecha final *'} placeholder="dd/mm/aaaa" value={values.indefinite ? '' : values.endDate} disabled={values.indefinite} onChange={(event) => update('endDate', formatDateInput(event.target.value))} />
        <label className="resource-form__checkbox">
          <input type="checkbox" checked={values.indefinite} onChange={(event) => update('indefinite', event.target.checked)} />
          <span>Sin fecha final (indefinido)</span>
        </label>
      </div>
      <div className="resource-form__span-2">
        <Field {...fieldProps('assignment.clientContactEmail')} label="Contacto por cliente" placeholder="correo@cliente.com" value={values.clientContactEmail} onChange={(event) => update('clientContactEmail', event.target.value)} />
      </div>
    </>
  )
}

interface ChosenProjectSectionProps extends AssignmentFieldsProps {
  editing: boolean
  choice: ProjectChoice
  initialProject?: ProjectOption
  terminated: boolean
  canCreateProjects: boolean
  onChangeProject?: () => void
  onCreateProject: () => void
}

/**
 * Registering (SCRUM-84, CA-01) & Editing (SCRUM-125, CA-09):
 * Shows the project as a fixed summary with «Cambiar proyecto» / «Cambiar de proyecto»,
 * and warns «Saldrá de <cliente · proyecto>» before saving when changing or removing a project.
 */
function ChosenProjectSection({
  editing,
  choice,
  initialProject,
  terminated,
  canCreateProjects,
  onChangeProject,
  onCreateProject,
  values,
  update,
  fieldProps,
  catalogs,
}: Readonly<ChosenProjectSectionProps>) {
  const project = choice.kind === 'project' ? choice.project : undefined
  const projectError = fieldProps('assignment.projectId').error ?? fieldProps('assignment.clientId').error
  const leavingInitialProject = Boolean(
    editing && initialProject && (!project || project.id !== initialProject.id),
  )

  let changeLabel = 'Elegir proyecto'
  if (project) {
    changeLabel = editing ? 'Cambiar de proyecto' : 'Cambiar proyecto'
  }

  return (
    <section className="resource-form__section" aria-labelledby="resource-form-project">
      <h2 id="resource-form-project">{project ? 'Asignación en este proyecto' : 'Proyecto'}</h2>
      <p className="resource-form__hint">
        {project
          ? 'El líder, el rol y la fecha final son de esta persona en este proyecto, aunque comparta proyecto con otros.'
          : 'Una persona está en un solo proyecto. Podrás asignarla después desde Proyectos o con «Asignar a proyecto».'}
      </p>
      <div className={`resource-form__chosen${projectError ? ' is-invalid' : ''}`}>
        <span className="resource-form__chosen-icon"><FolderIcon /></span>
        <div>
          <strong>{project ? projectTitle(project) : 'Sin proyecto por ahora'}</strong>
          <small>
            {project
              ? projectSummaryDetail(project)
              : editing
                ? 'Actualmente sin proyecto asignado. Usa «Elegir proyecto» si deseas asignarlo.'
                : 'Se registrará como Sin proyecto. Podrás asignarlo después desde Proyectos.'}
          </small>
        </div>
        {onChangeProject && (
          <Button id={fieldId('assignment.projectId')} variant="secondary" onClick={onChangeProject}>
            {changeLabel}
          </Button>
        )}
      </div>
      {leavingInitialProject && initialProject && (
        <p className="resource-form__warning" role="status">
          <AlertIcon />
          <span>Saldrá de <strong>{projectTitle(initialProject)}</strong> al guardar los cambios.</span>
        </p>
      )}
      {projectError && <p className="resource-form__error" role="alert">{projectError}</p>}
      {canCreateProjects && (
        <div className="resource-form__create-project">
          <Button variant="ghost" icon={<PlusIcon />} onClick={onCreateProject}>Crear proyecto</Button>
        </div>
      )}
      {project && terminated && (
        <p className="resource-form__warning">
          <AlertIcon />
          <span>
            Con Estado = Baja la persona se registra <strong>sin proyecto</strong>: no entra a {projectTitle(project)}. Cambia el
            estado si debe entrar al proyecto.
          </span>
        </p>
      )}
      {project && !terminated && (
        <div className="resource-form__panel resource-form__grid">
          <AssignmentFields values={values} update={update} fieldProps={fieldProps} catalogs={catalogs} />
        </div>
      )}
      {!project && !editing && (
        <p className="resource-form__info">
          Se registrará como <strong>Sin proyecto</strong>. Aparecerá primero al agregar colaboradores desde Proyectos.
        </p>
      )}
    </section>
  )
}

/** The NPD lead mark as the record was read (SCRUM-242) */
interface NpdLeadRecord {
  id: number
  npdLead: boolean
  collaborators: number
}

function collaboratorsText(count: number): string {
  return count === 1 ? '1 colaborador' : `${count} colaboradores`
}

interface NpdLeadSectionProps {
  record: NpdLeadRecord
  checked: boolean
  terminated: boolean
  error?: string
  onChange: (checked: boolean) => void
}

/**
 * HU-02 CA-10, CA-11 and CA-13 (SCRUM-242): marks or unmarks the person as NPD lead, shows how many
 * collaborators they lead and warns before unmarking a lead who still has some.
 */
function NpdLeadSection({ record, checked, terminated, error, onChange }: Readonly<NpdLeadSectionProps>) {
  const unmarking = record.npdLead && !checked
  return (
    <section className="resource-form__section" aria-labelledby="resource-form-npd-lead">
      <h2 id="resource-form-npd-lead">Líder NPD</h2>
      <div className="resource-form__npd-lead">
        <label className="resource-form__probation-box">
          <input
            id={fieldId('npdLead')}
            type="checkbox"
            checked={checked}
            // Someone on Baja cannot be marked; a lead can still be unmarked
            disabled={terminated && !checked}
            onChange={(event) => onChange(event.target.checked)}
          />
          <strong>Es Líder NPD</strong>
          <small>
            {terminated && !checked
              ? 'Una persona de Baja no se puede marcar como Líder NPD.'
              : 'Se puede elegir en el selector «Líder NPD». Si la desmarcas, ya no se podrá elegir. No hay ningún usuario de la plataforma asociado.'}
          </small>
        </label>
        {record.npdLead && (
          <div className="resource-form__npd-lead-count">
            <span className="resource-form__probation-label">Colaboradores a cargo</span>
            <Chip tone="info">{collaboratorsText(record.collaborators)}</Chip>
            {record.collaborators > 0 && <a href={leaderCollaboratorsPath(record.id)}>Ver sus colaboradores</a>}
          </div>
        )}
      </div>
      {error && <p className="resource-form__error" role="alert">{error}</p>}
      {unmarking && record.collaborators > 0 && (
        <p className="resource-form__warning" role="status">
          <AlertIcon />
          <span>
            Lidera a <strong>{collaboratorsText(record.collaborators)}</strong>. Al guardar ya no se podrá elegir como
            Líder NPD, y sus colaboradores deberán elegir un líder actual la próxima vez que se edite su registro.
          </span>
        </p>
      )}
    </section>
  )
}

type LoadState = 'loading' | 'ready' | 'error'

/**
 * Edit mode (HU-02): reads the record from GET /planner/resources/{id} and hands it to `onLoaded`.
 * `reload` discards unsaved changes, as «Recargar registro» asks.
 */
function useResourceRecord(resourceId: number | string | undefined, onLoaded: (resource: ResourceResponse) => void) {
  const [loadState, setLoadState] = useState<LoadState>(resourceId === undefined ? 'ready' : 'loading')

  const reload = useCallback(async () => {
    if (resourceId === undefined) return
    setLoadState('loading')
    try {
      const resource = await (await getResourcesApi()).getResource(resourceId)
      onLoaded(resource)
      setLoadState('ready')
    } catch {
      setLoadState('error')
    }
  }, [resourceId, onLoaded])

  useEffect(() => {
    const load = async () => { await reload() }
    void load()
  }, [reload])

  return { loadState, reload }
}

function RecordLoadState({ loadState, onRetry }: Readonly<{ loadState: LoadState; onRetry: () => void }>) {
  if (loadState === 'loading') {
    return <output className="resource-form__note">Cargando el registro…</output>
  }
  return (
    <div className="resource-form__summary" role="alert">
      <AlertIcon />
      <p>No se pudo cargar el registro del recurso.</p>
      <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
    </div>
  )
}

/** CA-08: tells which imported «No especificado» values must be replaced before saving */
function NotSpecifiedNotice({ fields }: Readonly<{ fields: string[] }>) {
  if (fields.length === 0) return null
  return (
    <output className="resource-form__summary">
      <AlertIcon />
      <p>
        Este registro viene del import con valores «No especificado» en{' '}
        {fields.map((path) => FIELD_LABELS[path] ?? path).join(' y ')}. Elige el valor real para poder guardar.
      </p>
    </output>
  )
}

export function RegisterResourceForm({
  canCreateProjects,
  resourceId,
  projectChoice = NO_PROJECT,
  onChangeProject,
  onProjectChoice,
  onRecordLoaded,
  onSaved,
  onCancel,
}: Readonly<RegisterResourceFormProps>) {
  const mode: FormMode = resourceId === undefined ? 'create' : 'edit'
  const [values, setValues] = useState<ResourceFormValues>(EMPTY_RESOURCE_FORM)
  const [editProjectChoice, setEditProjectChoice] = useState<ProjectChoice>(NO_PROJECT)
  const [initialEditProject, setInitialEditProject] = useState<ProjectOption | undefined>()
  const [editPickerOpen, setEditPickerOpen] = useState(false)
  const [version, setVersion] = useState<number>()
  const [toFix, setToFix] = useState<string[]>([])
  const [stale, setStale] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [showSummary, setShowSummary] = useState(false)
  const [generalError, setGeneralError] = useState('')
  const [duplicate, setDuplicate] = useState<{ id: number; name: string }>()
  const [saving, setSaving] = useState(false)
  const [catalogs, setCatalogs] = useState<Catalogs>()
  const [catalogsError, setCatalogsError] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [newProjectOpen, setNewProjectOpen] = useState(false)
  /** Registering with an employee number that is already taken: whose it is */
  const [existing, setExisting] = useState<{ id: number; employeeNumber: string }>()
  /** Edit mode: the NPD lead mark and collaborators as read (SCRUM-242) */
  const [npdLeadRecord, setNpdLeadRecord] = useState<NpdLeadRecord>()
  const summaryRef = useRef<HTMLDivElement>(null)

  const loadCatalogs = useCallback(() => {
    void getResourcesApi()
      .then((api) => api.getCatalogs())
      .then((loaded) => {
        setCatalogs(loaded)
        setCatalogsError(false)
      })
      .catch(() => setCatalogsError(true))
  }, [])

  const loadClients = useCallback(() => {
    void getProjectsApi()
      .then((api) => api.listClients())
      .then(setClients)
      .catch(() => setClients([]))
  }, [])

  useEffect(() => {
    loadCatalogs()
    loadClients()
  }, [loadCatalogs, loadClients])

  /** Edit mode: prefills the form with the record and the version the PUT will send */
  const applyRecord = useCallback((resource: ResourceResponse) => {
    const initialChoice = projectChoiceFromResource(resource)
    setValues(withProjectChoice(fromResourceResponse(resource), initialChoice))
    setEditProjectChoice(initialChoice)
    setInitialEditProject(initialChoice.kind === 'project' ? initialChoice.project : undefined)
    setVersion(resource.version)
    setToFix(resource.fieldsToFix)
    setNpdLeadRecord({ id: resource.id, npdLead: resource.npdLead ?? false, collaborators: resource.collaborators ?? 0 })
    setErrors({ ...fieldsToFixErrors(resource.fieldsToFix), ...formerLeaderErrors(resource) })
    setGeneralError('')
    setShowSummary(false)
    setStale(false)
    onRecordLoaded?.(resource)
  }, [onRecordLoaded])
  const { loadState, reload } = useResourceRecord(resourceId, applyRecord)
  const reloadRecord = () => { void reload() }

  useEffect(() => {
    if (showSummary) summaryRef.current?.focus()
  }, [showSummary])

  function update<K extends keyof ResourceFormValues>(key: K, value: ResourceFormValues[K]): void {
    setValues((previous) => ({ ...previous, [key]: value }))
    const path = ERROR_PATH[key] ?? key
    setErrors((previous) => {
      if (!(path in previous)) return previous
      const next = { ...previous }
      delete next[path]
      return next
    })
    if (key === 'employeeNumber') setDuplicate(undefined)
  }

  function changeHireDate(hireDate: string): void {
    update('hireDate', hireDate)
    update('onProbation', null)
  }

  function chooseEditProject(choice: ProjectChoice): void {
    setEditPickerOpen(false)
    setEditProjectChoice(choice)
    setValues((previous) => withProjectChoice(previous, choice))
    setErrors((previous) => {
      const next = { ...previous }
      delete next['assignment.clientId']
      delete next['assignment.projectId']
      return next
    })
  }

  function handleProjectCreated(project: Project): void {
    loadClients()
    const option = toProjectOption(project)
    if (mode === 'create') {
      onProjectChoice?.({ kind: 'project', project: option })
      return
    }
    chooseEditProject({ kind: 'project', project: option })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (saving) return
    setGeneralError('')
    setDuplicate(undefined)
    const validation = validateResourceForm(formValues, todayIso(), toFix)
    setErrors(validation)
    setShowSummary(false)
    if (Object.keys(validation).length > 0) {
      window.setTimeout(() => setShowSummary(true), 0)
      return
    }

    setSaving(true)
    try {
      const api = await getResourcesApi()
      const request = toResourceRequest(formValues, todayIso())
      // Only a changed mark is sent: null keeps it as it is (SCRUM-242)
      const npdLead = npdLeadRecord && formValues.npdLead !== npdLeadRecord.npdLead ? formValues.npdLead : null
      const resource = resourceId === undefined
        ? await api.createResource(request)
        : await api.updateResource(resourceId, { ...request, npdLead, version: version ?? 0 })
      onSaved(resource)
    } catch (cause) {
      handleApiError(cause)
      window.setTimeout(() => setShowSummary(true), 0)
    } finally {
      setSaving(false)
    }
  }

  function handleApiError(cause: unknown): void {
    const outcome = describeApiError(cause, mode)
    if (outcome.errors) setErrors(outcome.errors)
    if (outcome.duplicate) setDuplicate(outcome.duplicate)
    if (outcome.generalError) setGeneralError(outcome.generalError)
    setStale(Boolean(outcome.stale))
    const existingId = mode === 'create' ? existingResourceOf(cause) : undefined
    if (existingId !== undefined) setExisting({ id: existingId, employeeNumber: formValues.employeeNumber.trim() })
  }

  const fieldProps = (path: string) => ({
    id: fieldId(path),
    state: errors[path] ? 'error' as const : 'default' as const,
    error: errors[path],
  })

  const editing = mode === 'edit'
  const activeChoice = editing ? editProjectChoice : projectChoice
  const formValues = withProjectChoice(values, activeChoice)
  const errorFields = orderedErrorFields(errors)
  const terminated = formValues.status === 'BAJA'
  const today = todayIso()
  const probation = probationInfo(formValues, today)
  const situation = previewSituation(formValues)
  const chosenProject = activeChoice.kind === 'project' ? activeChoice.project : undefined

  if (loadState !== 'ready') return <RecordLoadState loadState={loadState} onRetry={reloadRecord} />

  return (
    <>
      {showSummary && (errorFields.length > 0 || generalError) && (
        <ErrorSummary
          errorFields={stale ? [] : errorFields}
          generalError={generalError}
          summaryRef={summaryRef}
          onReload={stale ? reloadRecord : undefined}
        />
      )}
      {editing && !showSummary && <NotSpecifiedNotice fields={toFix} />}
      {catalogsError && (
        <div className="resource-form__summary" role="alert">
          <AlertIcon />
          <p>No se pudieron cargar las listas del formulario.</p>
          <Button variant="secondary" onClick={loadCatalogs}>Reintentar</Button>
        </div>
      )}

      <div className="resource-form__layout">
        <form className="resource-form__card" noValidate onSubmit={(event) => void handleSubmit(event)} aria-label={editing ? 'Editar recurso' : 'Registrar recurso'}>
          <section className="resource-form__section" aria-labelledby="resource-form-collaborator">
            <h2 id="resource-form-collaborator">Datos del colaborador</h2>
            <p className="resource-form__hint">Datos de la persona en Infosgroup. No cambian al pasar de un proyecto a otro.</p>
            <div className="resource-form__grid">
              <div>
                <Field {...fieldProps('employeeNumber')} label="N° de empleado *" value={values.employeeNumber} onChange={(event) => update('employeeNumber', event.target.value)} />
                {duplicate && (
                  <a className="resource-form__duplicate" href={`/recursos/${duplicate.id}/editar`}>Abrir su registro</a>
                )}
              </div>
              <div className="resource-form__span-2">
                <Field {...fieldProps('name')} label="Nombre de empleado *" value={values.name} onChange={(event) => update('name', event.target.value)} />
              </div>
              <Field {...fieldProps('email')} label="Correo del recurso" placeholder="nombre@infosgroup.com" value={values.email} onChange={(event) => update('email', event.target.value)} />
              <Field {...fieldProps('jobTitleId')} label="Puesto" type="select" value={values.jobTitleId} onChange={(event) => update('jobTitleId', event.target.value)} options={toOptions(catalogs?.jobTitles, 'Selecciona un puesto')} />
              <Field {...fieldProps('positionId')} label="Posición en Infosgroup *" type="select" value={values.positionId} onChange={(event) => update('positionId', event.target.value)} options={toOptions(catalogs?.positions, 'Selecciona una posición')} />
              <Field {...fieldProps('level')} label="Nivel" placeholder="Ej. 3" value={values.level} onChange={(event) => update('level', event.target.value.replace(/\D/g, '').slice(0, 5))} />
              <Field {...fieldProps('businessUnitId')} label="UEN" type="select" value={values.businessUnitId} onChange={(event) => update('businessUnitId', event.target.value)} options={toOptions(catalogs?.businessUnits, 'Selecciona una UEN')} />
              <Field {...fieldProps('workModeId')} label="Modalidad laboral *" type="select" value={values.workModeId} onChange={(event) => update('workModeId', event.target.value)} options={toOptions(catalogs?.workModes, 'Selecciona una modalidad')} />
              <div>
                <Field {...fieldProps('genderId')} label="Género *" type="select" value={values.genderId} onChange={(event) => update('genderId', event.target.value)} options={toOptions(catalogs?.genders, 'Selecciona un género')} />
                <p className="resource-form__help">Provisional: fuente y categorías por confirmar con el cliente.</p>
              </div>
              <Field {...fieldProps('talentReviewId')} label="Resultado de Talent Review" type="select" value={values.talentReviewId} onChange={(event) => update('talentReviewId', event.target.value)} options={toOptions(catalogs?.talentReviews, 'Sin resultado')} />
            </div>

            <h3 className="resource-form__subheading">Contrato</h3>
            <div className="resource-form__grid">
              <div>
                <Field {...fieldProps('hireDate')} label="Fecha de inicio de contrato *" placeholder="dd/mm/aaaa" value={values.hireDate} onChange={(event) => changeHireDate(formatDateInput(event.target.value))} />
                <p className="resource-form__help">Día en que entró a Infosgroup.</p>
              </div>
              <div className="resource-form__span-2 resource-form__probation">
                <span className="resource-form__probation-label">Periodo de prueba</span>
                <label className="resource-form__probation-box">
                  <input
                    type="checkbox"
                    checked={probation.checked}
                    disabled={!probation.endDate}
                    onChange={(event) => update('onProbation', event.target.checked)}
                  />
                  <strong>En periodo de prueba</strong>
                  <small aria-live="polite">{probationText(probation)}</small>
                </label>
              </div>
            </div>

            <h3 className="resource-form__subheading">Estado</h3>
            <div className="resource-form__grid">
              <Field {...fieldProps('status')} label="Estado *" type="select" value={values.status} onChange={(event) => update('status', event.target.value as ResourceFormValues['status'])} options={(catalogs?.statuses ?? DEFAULT_STATUSES).map((status) => ({ value: status.code, label: status.label }))} />
              <div className="resource-form__span-2 resource-form__situation">
                <span className="resource-form__situation-label">Situación en el proyecto</span>
                <div>
                  <span className={`resource-form__chip resource-form__chip--${situation.code.toLowerCase()}`}>{situation.label}</span>
                  <span className="resource-form__help">Se calcula con el proyecto y la fecha final</span>
                </div>
              </div>
              {terminated && (
                <>
                  <Field {...fieldProps('termination.reasonId')} label="Motivo de desvinculación *" type="select" value={values.terminationReasonId} onChange={(event) => update('terminationReasonId', event.target.value)} options={toOptions(catalogs?.terminationReasons, 'Selecciona un motivo')} />
                  <Field {...fieldProps('termination.date')} label="Fecha de desvinculación *" placeholder="dd/mm/aaaa" value={values.terminationDate} onChange={(event) => update('terminationDate', formatDateInput(event.target.value))} />
                  <p className="resource-form__help resource-form__align-end">No puede ser anterior al inicio de contrato.</p>
                </>
              )}
            </div>
          </section>
          {editing && npdLeadRecord && (
            <NpdLeadSection
              record={npdLeadRecord}
              checked={values.npdLead}
              terminated={terminated}
              error={errors.npdLead}
              onChange={(checked) => update('npdLead', checked)}
            />
          )}
          <ChosenProjectSection
            editing={editing}
            choice={activeChoice}
            initialProject={initialEditProject}
            terminated={terminated}
            canCreateProjects={canCreateProjects}
            onChangeProject={editing ? () => setEditPickerOpen(true) : onChangeProject}
            onCreateProject={() => setNewProjectOpen(true)}
            values={values}
            update={update}
            fieldProps={fieldProps}
            catalogs={catalogs}
          />

          <footer className="resource-form__actions">
            <p>Cada cambio queda en la auditoría con tu usuario, la fecha y los valores.</p>
            <div>
              <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{submitLabel(editing, saving)}</Button>
            </div>
          </footer>
        </form>
        <RosterPreview
          today={today}
          hireDate={toIsoDate(values.hireDate)}
          probationEnd={probation.endDate}
          onProbation={probation.checked}
          project={!terminated && formValues.withProject
            ? { name: chosenProject?.name, endDate: toIsoDate(values.endDate), indefinite: values.indefinite }
            : undefined}
        />
      </div>

      {editing && (
        <ProjectPickerDrawer
          open={editPickerOpen}
          canCreateProjects={canCreateProjects}
          initialChoice={editProjectChoice}
          onContinue={chooseEditProject}
          onClose={() => setEditPickerOpen(false)}
        />
      )}

      <NewProjectModal
        open={newProjectOpen}
        clients={clients}
        onCreated={(project) => handleProjectCreated(project)}
        onClose={() => setNewProjectOpen(false)}
      />

      {existing && (
        <ExistingResourceModal
          resourceId={existing.id}
          employeeNumber={existing.employeeNumber}
          choice={projectChoice}
          assignment={toResourceRequest(formValues, today).assignment}
          onAssigned={onSaved}
          onClose={() => setExisting(undefined)}
        />
      )}
    </>
  )
}
