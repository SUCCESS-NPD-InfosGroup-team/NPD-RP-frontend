import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import closeIcon from '../../assets/modal-close.svg'
import deleteUserDangerIcon from '../../assets/user-delete-danger.svg'
import deleteUserWhiteIcon from '../../assets/user-delete-white.svg'
import deleteWarningIcon from '../../assets/user-delete-warning.svg'
import { resourcesApi } from '../../services/resources.api'
import type { Catalogs, ResourceResponse } from '../../services/resources.types'
import { UsersApiError, usersApi } from '../../services/users'
import type {
  ExistingNpdLeadEmployee,
  NpdLeadEmployeeRequest,
  Role,
  RoleCode,
  User,
} from '../../services/users.types'
import {
  EMPTY_RESOURCE_FORM,
  validateResourceForm,
  type ResourceFormValues,
} from '../../components/recursos/resourceForm'
import { fromIsoDate, formatDateInput, todayIso, toIsoDate } from '../../utils/dates'
import './EditUserModal.css'

interface EditUserModalProps {
  user: User
  roles: readonly Role[]
  onClose: () => void
  onUpdated: (updated: User, previous: User) => void
  onDeleted: (deleted: User) => void
}

type EmployeeForm = Pick<
  ResourceFormValues,
  'employeeNumber' | 'positionId' | 'workModeId' | 'genderId' | 'hireDate' | 'status'
>
type EditErrors = Record<string, string | undefined>
type EditorStep = 'account' | 'employee'
type CandidateMatch = NonNullable<UsersApiError['matchedBy']>

const EMPTY_EMPLOYEE_FORM: EmployeeForm = {
  employeeNumber: '',
  positionId: '',
  workModeId: '',
  genderId: '',
  hireDate: '',
  status: 'ACTIVO',
}

const DATE_FORMAT = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})
const TIME_FORMAT = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit' })

const EXISTING_EMPLOYEE_REASONS: Record<NonNullable<UsersApiError['reason']>, string> = {
  HAS_USER: 'Este empleado ya tiene un usuario vinculado.',
  NOT_NPD_LEAD: 'Este empleado no está registrado como líder NPD.',
  TERMINATED: 'Este empleado está dado de baja y no se puede vincular.',
}

export function EditUserModal({ user, roles, onClose, onUpdated, onDeleted }: Readonly<EditUserModalProps>) {
  const dialogRef = useRef<HTMLElement>(null)
  const retrySaveRef = useRef<() => Promise<void>>(async () => undefined)
  const catalogsRequestStarted = useRef(false)
  const resourceRequestStarted = useRef(false)
  const [baseUser, setBaseUser] = useState(user)
  const [fullName, setFullName] = useState(user.fullName)
  const [role, setRole] = useState<RoleCode>(user.role)
  const [employeeForm, setEmployeeForm] = useState<EmployeeForm>(EMPTY_EMPLOYEE_FORM)
  const [step, setStep] = useState<EditorStep>('account')
  const [errors, setErrors] = useState<EditErrors>({})
  const [apiError, setApiError] = useState<{ title: string; detail: string } | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<{ title: string; detail: string; retry: boolean } | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [repairEmployeeRequired, setRepairEmployeeRequired] = useState(false)
  const [existingEmployee, setExistingEmployee] = useState<ExistingNpdLeadEmployee | null>(null)
  const [candidateMatch, setCandidateMatch] = useState<CandidateMatch | null>(null)
  const [activeTab, setActiveTab] = useState<'account' | 'planner'>('account')
  const [catalogs, setCatalogs] = useState<Catalogs>()
  const [catalogsError, setCatalogsError] = useState('')
  const [resource, setResource] = useState<ResourceResponse>()
  const [resourceError, setResourceError] = useState('')

  const hasLinkedNpdLead = role === 'npd-leader' && Boolean(baseUser.employee)
  const isNewNpdLead = role === 'npd-leader' && !baseUser.employee && baseUser.role !== 'npd-leader'
  const catalogsLoading = step === 'employee' && !catalogs && !catalogsError
  const resourceLoading = activeTab === 'planner' && Boolean(baseUser.employee) && !resource && !resourceError

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting && !deleting) {
        onClose()
        return
      }
      if (event.key !== 'Tab' || !dialogRef.current) return
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href]',
      ))
      if (focusable.length === 0) return
      const first = focusable[0]
      const last = focusable.at(-1)
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [deleting, onClose, submitting])

  useEffect(() => {
    const target = confirmingDelete
      ? dialogRef.current?.querySelector<HTMLElement>('button:not([disabled])')
      : dialogRef.current?.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled])')
    target?.focus()
  }, [step, activeTab, confirmingDelete])

  useEffect(() => {
    if (step !== 'employee' || catalogs || catalogsRequestStarted.current || catalogsError) return
    catalogsRequestStarted.current = true
    resourcesApi.getCatalogs()
      .then(setCatalogs)
      .catch((cause: unknown) => {
        setCatalogsError(cause instanceof Error
          ? `No se pudieron cargar las opciones de empleado. ${cause.message}`
          : 'No se pudieron cargar las opciones de empleado. Intenta nuevamente.')
      })
      .finally(() => { catalogsRequestStarted.current = false })
  }, [step, catalogs, catalogsError])

  useEffect(() => {
    if (activeTab !== 'planner' || !baseUser.employee || resource || resourceRequestStarted.current || resourceError) return
    resourceRequestStarted.current = true
    resourcesApi.getResource(baseUser.employee.id)
      .then(setResource)
      .catch((cause: unknown) => {
        setResourceError(cause instanceof Error
          ? `No se pudo cargar el registro de empleado. ${cause.message}`
          : 'No se pudo cargar el registro de empleado. Intenta nuevamente.')
      })
      .finally(() => { resourceRequestStarted.current = false })
  }, [activeTab, baseUser.employee, resource, resourceError])

  function setEmployeeValue<K extends keyof EmployeeForm>(field: K, value: EmployeeForm[K]): void {
    setEmployeeForm((previous) => ({ ...previous, [field]: value }))
    const apiField = field === 'employeeNumber' ? 'employeeNumber' : field
    setErrors((previous) => ({
      ...previous,
      [apiField]: undefined,
      [`employee.${apiField}`]: undefined,
    }))
    setApiError(null)
  }

  function validateAccount(): boolean {
    const next: EditErrors = {}
    const trimmed = fullName.trim()
    if (!trimmed) next.fullName = 'Escribe el nombre completo.'
    else if (trimmed.length > 150) next.fullName = 'El nombre puede tener hasta 150 caracteres.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  function validateEmployee(): boolean {
    const values: ResourceFormValues = {
      ...EMPTY_RESOURCE_FORM,
      ...employeeForm,
      name: fullName.trim(),
      withProject: false,
    }
    const validation = validateResourceForm(values, todayIso())
    const next: EditErrors = {}
    for (const field of ['employeeNumber', 'positionId', 'workModeId', 'genderId', 'hireDate', 'status']) {
      if (validation[field]) next[field] = validation[field]
    }
    setErrors((previous) => ({ ...previous, ...next }))
    return Object.keys(next).length === 0
  }

  async function save(linkEmployeeId?: number, employee?: NpdLeadEmployeeRequest): Promise<void> {
    setSubmitting(true)
    setApiError(null)
    setExistingEmployee(null)
    const previous = baseUser
    const request = {
      version: previous.version,
      fullName: fullName.trim(),
      role,
      ...(employee ? { employee } : {}),
      ...(linkEmployeeId !== undefined ? { linkEmployeeId } : {}),
    }
    retrySaveRef.current = () => save(linkEmployeeId, employee)
    try {
      const updated = await usersApi.updateUser(previous.id, request)
      onUpdated(updated, previous)
    } catch (cause) {
      if (!(cause instanceof UsersApiError)) {
        setApiError({
          title: 'No se pudo guardar el usuario',
          detail: 'Revisa tu conexión e intenta nuevamente.',
        })
        return
      }
      if (cause.code === 'VALIDATION_FAILED' && cause.errors?.length) {
        const nextErrors: EditErrors = {}
        let hasEmployeeError = false
        for (const item of cause.errors) {
          if (item.field === 'fullName') nextErrors.fullName ??= item.message
          else if (item.field.startsWith('employee.')) {
            const field = item.field.slice('employee.'.length)
            if (['employeeNumber', 'positionId', 'workModeId', 'genderId', 'hireDate', 'status'].includes(field)) {
              nextErrors[field] ??= item.message
              hasEmployeeError = true
            }
          }
        }
        setErrors(nextErrors)
        if (hasEmployeeError) setStep('employee')
        if (Object.keys(nextErrors).length === 0) {
          setApiError({ title: cause.title, detail: cause.detail })
        }
      } else if (cause.code === 'CONCURRENT_MODIFICATION') {
        try {
          const refreshed = await usersApi.getUser(previous.id)
          setBaseUser(refreshed)
          setFullName(refreshed.fullName)
          setRole(refreshed.role)
          setStep('account')
          setActiveTab('account')
          setEmployeeForm(EMPTY_EMPLOYEE_FORM)
          setResource(undefined)
          setResourceError('')
          setErrors({})
          setApiError({
            title: 'El usuario fue actualizado',
            detail: 'Otra persona modificó este usuario. Recargamos la versión más reciente; revisa los datos antes de guardar.',
          })
        } catch (reloadError) {
          setApiError({
            title: 'El usuario fue actualizado',
            detail: reloadError instanceof Error
              ? `Otra persona modificó este usuario, pero no se pudo recargar. ${reloadError.message}`
              : 'Otra persona modificó este usuario, pero no se pudo recargar. Intenta nuevamente.',
          })
        }
      } else if (cause.code === 'NPD_LEAD_WITHOUT_EMPLOYEE') {
        setRepairEmployeeRequired(true)
        setStep('employee')
        setApiError({
          title: 'Faltan los datos de empleado',
          detail: 'Este usuario tiene el rol NPD Lead pero no está vinculado a un empleado. Completa sus datos para continuar.',
        })
      } else if (cause.code === 'EXISTING_NPD_LEAD_EMPLOYEE' && cause.existingEmployee && cause.matchedBy) {
        setExistingEmployee(cause.existingEmployee)
        setCandidateMatch(cause.matchedBy)
      } else if (cause.code === 'EXISTING_NPD_LEAD_EMPLOYEE') {
        setApiError({ title: cause.title, detail: cause.detail })
      } else if (cause.code === 'EMPLOYEE_NOT_LINKABLE') {
        const reason = cause.reason ? EXISTING_EMPLOYEE_REASONS[cause.reason] : cause.detail
        const resourceName = cause.existingResourceName
        setApiError({
          title: 'No se puede vincular el empleado',
          detail: resourceName ? `${reason} Registro: ${resourceName}.` : reason,
        })
      } else if (cause.code === 'IDENTITY_PROVIDER_UNAVAILABLE') {
        setRetrying(true)
        setApiError({
          title: cause.title,
          detail: `${cause.detail} No se cambió ningún dato. Puedes reintentar.`,
        })
      } else {
        setApiError({ title: cause.title, detail: cause.detail })
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function deleteAccount(): Promise<void> {
    setDeleting(true)
    setDeleteError(null)
    try {
      await usersApi.deleteUser(baseUser.id, baseUser.version)
      onDeleted(baseUser)
    } catch (cause) {
      if (!(cause instanceof UsersApiError)) {
        setDeleteError({
          title: 'No se pudo eliminar al usuario',
          detail: 'No se eliminó nada. Revisa tu conexión e intenta nuevamente.',
          retry: true,
        })
        return
      }
      if (cause.code === 'NOT_FOUND') {
        onDeleted(baseUser)
      } else if (cause.code === 'CONCURRENT_MODIFICATION') {
        try {
          const refreshed = await usersApi.getUser(baseUser.id)
          setBaseUser(refreshed)
          setDeleteError({
            title: 'El usuario fue actualizado',
            detail: 'Otra persona modificó este usuario. Recargamos la versión más reciente; vuelve a revisar antes de eliminarlo.',
            retry: false,
          })
        } catch (reloadError) {
          if (reloadError instanceof UsersApiError && reloadError.code === 'NOT_FOUND') {
            onDeleted(baseUser)
          } else {
            setDeleteError({
              title: 'No se pudo recargar el usuario',
              detail: reloadError instanceof Error
                ? `Otra persona modificó este usuario, pero no se pudo recargar. ${reloadError.message}`
                : 'Otra persona modificó este usuario, pero no se pudo recargar. Intenta nuevamente.',
              retry: false,
            })
          }
        }
      } else if (cause.code === 'LAST_OPERATIONS_ADMINISTRATOR') {
        const detail = cause.detail.toLocaleLowerCase().includes('eliminar')
          ? cause.detail
          : `No se puede eliminar al último administrador de operaciones. ${cause.detail}`
        setDeleteError({ title: cause.title, detail, retry: false })
      } else if (cause.code === 'IDENTITY_PROVIDER_UNAVAILABLE') {
        setDeleteError({
          title: cause.title,
          detail: `${cause.detail} No se eliminó nada. Puedes reintentar.`,
          retry: true,
        })
      } else {
        setDeleteError({ title: cause.title, detail: cause.detail, retry: false })
      }
    } finally {
      setDeleting(false)
    }
  }

  async function submitAccount(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!validateAccount()) return
    setRetrying(false)
    if (role === 'npd-leader' && !baseUser.employee && (baseUser.role !== 'npd-leader' || repairEmployeeRequired)) {
      setStep('employee')
      return
    }
    await save()
  }

  async function submitEmployee(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (!validateAccount() || !validateEmployee()) return
    const hireDate = toIsoDate(employeeForm.hireDate)
    if (!hireDate || !employeeForm.status || employeeForm.status === 'BAJA') return
    setRetrying(false)
    await save(undefined, {
      employeeNumber: employeeForm.employeeNumber.trim(),
      genderId: Number(employeeForm.genderId),
      positionId: Number(employeeForm.positionId),
      workModeId: Number(employeeForm.workModeId),
      hireDate,
      status: employeeForm.status,
    })
  }

  function goBackToAccount(): void {
    setStep('account')
    setApiError(null)
    setErrors({})
  }

  const dialogTitle = step === 'employee'
    ? `Cambiar a ${fullName.trim() || baseUser.fullName} a NPD Lead`
    : `Editar a ${baseUser.fullName}`

  return (
    <div className={`users-edit-overlay${confirmingDelete ? ' users-edit-overlay--confirmation' : ''}`} onMouseDown={(event) => {
      if (event.target === event.currentTarget && !submitting && !deleting) onClose()
    }}>
      <section
        ref={dialogRef}
        className={`users-edit${confirmingDelete ? ' users-edit--delete-confirmation' : step === 'employee' || hasLinkedNpdLead ? ' users-edit--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={confirmingDelete ? 'delete-user-title' : 'edit-user-title'}
      >
        {confirmingDelete
          ? <DeleteUserConfirmation
              user={baseUser}
              error={deleteError}
              deleting={deleting}
              onBack={() => {
                setDeleteError(null)
                setConfirmingDelete(false)
              }}
              onCancel={onClose}
              onConfirm={() => void deleteAccount()}
            />
          : <>
        <header className="users-edit__header">
          {step === 'employee'
            ? <div className="users-edit__heading users-edit__heading--employee">
                <h2 id="edit-user-title">{dialogTitle}</h2>
                <p>Un NPD Lead también es empleado de NPD. Completa sus datos de empleado para poder elegirlo como líder NPD cuando registres un recurso.</p>
              </div>
            : <>
                <div className="users-edit__avatar" aria-hidden="true">{initials(baseUser.fullName)}</div>
                <div className="users-edit__heading">
                  <h2 id="edit-user-title">{dialogTitle}</h2>
                  <p>{baseUser.email}</p>
                </div>
              </>}
          <button className="users-edit__close" type="button" aria-label="Cerrar" onClick={onClose} disabled={submitting || deleting}>
            <img src={closeIcon} alt="" />
          </button>
        </header>

        {existingEmployee
          ? <ExistingEmployeeConfirmation
              employee={existingEmployee}
                matchedBy={candidateMatch}
              onCancel={() => setExistingEmployee(null)}
              onConfirm={() => void save(existingEmployee.id)}
              submitting={submitting}
            />
          : step === 'employee'
            ? <form className="users-edit__form" noValidate onSubmit={(event) => void submitEmployee(event)}>
                <div className="users-edit__body">
                  <div className="users-edit__person-card users-edit__person-card--lead">
                    <span className="users-edit__avatar" aria-hidden="true">{initials(fullName || baseUser.fullName)}</span>
                    <span><strong>{fullName.trim() || baseUser.fullName}</strong><small>{baseUser.email}</small></span>
                    <span className="users-edit__role-chip">NPD Lead</span>
                  </div>
                  {apiError && <ErrorBanner error={apiError} onRetry={retrying ? () => void retrySaveRef.current() : undefined} />}
                  {catalogsError && (
                    <div className="users-edit__catalog-error" role="alert">
                      <p>{catalogsError}</p>
                      <Button variant="secondary" onClick={() => {
                        setCatalogs(undefined)
                        setCatalogsError('')
                      }}>Reintentar</Button>
                    </div>
                  )}
                  {catalogsLoading && <p className="users-edit__muted">Cargando opciones de empleado…</p>}
                  <fieldset className="users-edit__employee-fields" disabled={!catalogs || catalogsLoading || submitting}>
                    <legend>DATOS DE EMPLEADO <span>Obligatorios para registrarlo en Recursos</span></legend>
                    <Field
                      id="edit-employee-number"
                      label="N° de empleado *"
                      value={employeeForm.employeeNumber}
                      error={errors.employeeNumber}
                      state={errors.employeeNumber ? 'error' : 'default'}
                      onChange={(event) => setEmployeeValue('employeeNumber', event.target.value)}
                    />
                    <Field
                      id="edit-employee-gender"
                      label="Género *"
                      type="select"
                      value={employeeForm.genderId}
                      options={catalogOptions(catalogs?.genders, 'Selecciona un género')}
                      error={errors.genderId}
                      state={errors.genderId ? 'error' : 'default'}
                      onChange={(event) => setEmployeeValue('genderId', event.target.value)}
                    />
                    <Field
                      id="edit-employee-position"
                      label="Posición en Infosgroup *"
                      type="select"
                      value={employeeForm.positionId}
                      options={catalogOptions(catalogs?.positions, 'Selecciona una posición')}
                      error={errors.positionId}
                      state={errors.positionId ? 'error' : 'default'}
                      onChange={(event) => setEmployeeValue('positionId', event.target.value)}
                    />
                    <Field
                      id="edit-employee-work-mode"
                      label="Modalidad laboral *"
                      type="select"
                      value={employeeForm.workModeId}
                      options={catalogOptions(catalogs?.workModes, 'Selecciona una modalidad')}
                      error={errors.workModeId}
                      state={errors.workModeId ? 'error' : 'default'}
                      onChange={(event) => setEmployeeValue('workModeId', event.target.value)}
                    />
                    <div className="users-edit__date-group">
                      <Field
                        id="edit-employee-hire-date"
                        label="Fecha de inicio de contrato *"
                        value={employeeForm.hireDate}
                        placeholder="dd/mm/aaaa"
                        error={errors.hireDate}
                        state={errors.hireDate ? 'error' : 'default'}
                        onChange={(event) => setEmployeeValue('hireDate', formatDateInput(event.target.value))}
                      />
                      <p>Día en que entró a Infosgroup.</p>
                    </div>
                    <Field
                      id="edit-employee-status"
                      label="Estado *"
                      type="select"
                      value={employeeForm.status}
                      options={[
                        { value: 'ACTIVO', label: 'Activo' },
                        { value: 'LICENCIA', label: 'Licencia' },
                      ]}
                      error={errors.status}
                      state={errors.status ? 'error' : 'default'}
                      onChange={(event) => setEmployeeValue('status', event.target.value as EmployeeForm['status'])}
                    />
                  </fieldset>
                  <p className="users-edit__hint">
                    Si el N° ya existe, te ofrecemos vincular su usuario a ese empleado. Se registra sin proyecto y sin líder NPD propio. Queda en auditoría.
                  </p>
                </div>
                <footer className="users-edit__footer users-edit__footer--employee">
                  <Button variant="secondary" onClick={goBackToAccount} disabled={submitting}>Atrás</Button>
                  <div>
                    <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancelar</Button>
                    <Button type="submit" disabled={submitting || catalogsLoading || !catalogs}>
                      {submitting ? 'Guardando…' : 'Guardar y cambiar a NPD Lead'}
                    </Button>
                  </div>
                </footer>
              </form>
            : <form className="users-edit__form" noValidate onSubmit={(event) => void submitAccount(event)}>
                <div className="users-edit__body">
                  {hasLinkedNpdLead && (
                    <div className="users-edit__tabs" role="tablist" aria-label="Datos del usuario">
                      <button type="button" role="tab" aria-selected={activeTab === 'account'} onClick={() => setActiveTab('account')}>Usuario de la app</button>
                      <button type="button" role="tab" aria-selected={activeTab === 'planner'} onClick={() => setActiveTab('planner')}>Registro en NPD Resource Planner</button>
                    </div>
                  )}
                  {hasLinkedNpdLead && <p className="users-edit__muted">Guardar cambios guarda lo que cambies en las dos pestañas.</p>}
                  {activeTab === 'account' && (
                    <>
                      {apiError && <ErrorBanner error={apiError} onRetry={retrying ? () => void retrySaveRef.current() : undefined} />}
                      <Field
                        id="edit-user-full-name"
                        label="Nombre completo *"
                        value={fullName}
                        error={errors.fullName}
                        state={errors.fullName ? 'error' : 'default'}
                        onChange={(event) => {
                          setFullName(event.target.value)
                          setErrors((previous) => ({ ...previous, fullName: undefined }))
                          setApiError(null)
                          setRetrying(false)
                        }}
                      />
                      {hasLinkedNpdLead && <p className="users-edit__muted">También se actualiza en su registro de empleado.</p>}
                      <Field
                        id="edit-user-role"
                        label="Rol *"
                        type="select"
                        value={role}
                        options={roles.map((item) => ({ value: item.code, label: item.name }))}
                        error={errors.role}
                        state={errors.role ? 'error' : 'default'}
                        onChange={(event) => {
                          setRole(event.target.value as RoleCode)
                          if (event.target.value !== 'npd-leader') setActiveTab('account')
                          setErrors((previous) => ({ ...previous, role: undefined }))
                          setApiError(null)
                          setRetrying(false)
                        }}
                      />
                      <p className="users-edit__muted">El cambio aplica desde su próxima acción. Queda en la auditoría.</p>
                      {isNewNpdLead && (
                        <div className="users-edit__info" role="status">
                          Un NPD Lead también se registra como empleado. Al pulsar Guardar cambios te pediremos sus datos de empleado para poder elegirlo como líder NPD cuando registres un recurso.
                        </div>
                      )}
                      {baseUser.role === 'npd-leader' && role !== 'npd-leader' && (
                        <div className="users-edit__warning" role="status">
                          <strong>{baseUser.fullName} dejará de ser NPD Lead.</strong> Su registro de empleado se conserva en Recursos, pero ya no podrás elegirlo como líder NPD.
                          {baseUser.employee && baseUser.employee.collaborators > 0 && (
                            <> Tiene {baseUser.employee.collaborators} {baseUser.employee.collaborators === 1 ? 'colaborador' : 'colaboradores'} a cargo: reasigna sus colaboradores a otro líder.</>
                          )}
                        </div>
                      )}
                      <dl className="users-edit__metadata">
                        <dt>Correo</dt><dd>{baseUser.email}</dd>
                        <dt>Estado</dt><dd><span className={`users-edit__state users-edit__state--${baseUser.state.toLowerCase()}`}>{stateLabel(baseUser.state)}</span></dd>
                        <dt>Último acceso</dt><dd>{formatLastAccess(baseUser.lastAccessAt)}</dd>
                        <dt>Creado</dt><dd>{formatCreatedAt(baseUser.createdAt)} por {baseUser.createdBy}</dd>
                      </dl>
                      <section className="users-edit__delete-zone" aria-label="Eliminar usuario">
                        <div>
                          <h3>Eliminar usuario</h3>
                          <p>
                            Lo borra de la base de datos y cierra sus sesiones al instante. <strong>No se puede deshacer.</strong>
                            {baseUser.role === 'npd-leader' && ' Su registro de empleado se conserva en Recursos.'}
                          </p>
                        </div>
                        <Button
                          variant="danger"
                          icon={<img src={deleteUserDangerIcon} alt="" />}
                          onClick={() => {
                            setDeleteError(null)
                            setConfirmingDelete(true)
                          }}
                          disabled={submitting || deleting}
                        >
                          Eliminar usuario
                        </Button>
                      </section>
                    </>
                  )}
                  {activeTab === 'planner' && (
                    <EmployeeDetails
                      resource={resource}
                      loading={resourceLoading}
                      error={resourceError}
                      employeeId={baseUser.employee?.id}
                      collaborators={baseUser.employee?.collaborators ?? 0}
                      onRetry={() => {
                        setResource(undefined)
                        setResourceError('')
                      }}
                    />
                  )}
                </div>
                <footer className="users-edit__footer">
                  <Button variant="secondary" onClick={onClose} disabled={submitting}>Cancelar</Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Guardando…' : 'Guardar cambios'}
                  </Button>
                </footer>
              </form>}
          </>}
      </section>
    </div>
  )
}

function DeleteUserConfirmation({
  user,
  error,
  deleting,
  onBack,
  onCancel,
  onConfirm,
}: Readonly<{
  user: User
  error: { title: string; detail: string; retry: boolean } | null
  deleting: boolean
  onBack: () => void
  onCancel: () => void
  onConfirm: () => void
}>) {
  const isNpdLead = user.role === 'npd-leader'
  return (
    <>
      <header className="users-delete__header">
        <h2 id="delete-user-title">¿Eliminar a {user.fullName}?</h2>
        <button className="users-edit__close" type="button" aria-label="Cerrar" onClick={onCancel} disabled={deleting}>
          <img src={closeIcon} alt="" />
        </button>
      </header>
      <div className="users-delete__body">
        <p>Su usuario se borra de la base de datos y sus sesiones se cierran al instante: ya no podrá entrar a la plataforma.</p>
        {error && <ErrorBanner error={error} onRetry={error.retry ? onConfirm : undefined} />}
        <div className="users-delete__warning" role="note">
          <img src={deleteWarningIcon} alt="" />
          <p><strong>No se puede deshacer.</strong> Si necesita volver a entrar, tendrás que crear su usuario de nuevo.</p>
        </div>
        <p className="users-delete__audit">
          La auditoría conserva lo que hizo, con su nombre y correo.
          {isNpdLead && ' Solo se elimina su usuario: su registro de empleado sigue en Recursos y lo puedes seguir eligiendo como líder NPD.'}
        </p>
      </div>
      <footer className="users-delete__footer">
        <Button variant="secondary" onClick={onBack} disabled={deleting}>Volver</Button>
        <div>
          <Button variant="secondary" onClick={onCancel} disabled={deleting}>Cancelar</Button>
          <Button variant="primary" icon={<img src={deleteUserWhiteIcon} alt="" />} onClick={onConfirm} disabled={deleting}>
            {deleting ? 'Eliminando…' : 'Eliminar usuario'}
          </Button>
        </div>
      </footer>
    </>
  )
}

function ExistingEmployeeConfirmation({
  employee,
  matchedBy,
  onCancel,
  onConfirm,
  submitting,
}: Readonly<{
  employee: ExistingNpdLeadEmployee
  matchedBy: CandidateMatch | null
  onCancel: () => void
  onConfirm: () => void
  submitting: boolean
}>) {
  const byEmail = matchedBy === 'EMAIL'
  return (
    <div className="users-edit__body users-edit__confirmation">
      <h3>{byEmail ? 'Ya existe un empleado con este correo' : `El N° ${employee.employeeNumber} ya está registrado`}</h3>
      <p>
        {matchedBy === null
          ? <>El correo o el N° de empleado coincide con un registro que todavía no tiene usuario. Para no duplicarlo, confirma si quieres vincular tu usuario a este empleado:</>
          : byEmail
          ? <>El correo <strong>{employee.email}</strong> pertenece a un empleado que todavía no tiene usuario. Para no duplicarlo, confirma si quieres vincular tu usuario a este registro:</>
          : <>El N° de empleado <strong>{employee.employeeNumber}</strong> ya está registrado. Para no duplicarlo, confirma si quieres vincular tu usuario a este registro:</>}
      </p>
      <div className="users-edit__person-card">
        <span className="users-edit__avatar" aria-hidden="true">{initials(employee.name)}</span>
        <span><strong>{employee.name}</strong><small>N° {employee.employeeNumber} · {employee.position ?? 'Sin posición'}</small></span>
        <span className="users-edit__role-chip">NPD Lead</span>
      </div>
      <dl className="users-edit__employee-summary">
        <dt>Proyecto</dt><dd>{employee.project ?? 'Sin proyecto'}</dd>
        <dt>Su líder NPD</dt><dd>{employee.leader ?? 'Sin líder'}</dd>
        <dt>Estado</dt><dd>{employee.status}</dd>
        <dt>Inicio de contrato</dt><dd>{formatCreatedAt(employee.hireDate)}</dd>
        <dt>Correo en su registro</dt><dd>{employee.email ?? 'Sin correo'}</dd>
      </dl>
      <div className="users-edit__info">
        Sus datos de empleado no cambian. Recibirá un correo para activar su cuenta con rol NPD Lead y lo podrás elegir como líder NPD en Recursos.
      </div>
      <p className="users-edit__question">¿Está bien crear el usuario de {employee.name} vinculado a este empleado?</p>
      <footer className="users-edit__footer">
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>Cancelar</Button>
        <Button onClick={onConfirm} disabled={submitting}>{submitting ? 'Vinculando…' : 'Sí, vincular empleado'}</Button>
      </footer>
    </div>
  )
}

function EmployeeDetails({
  resource,
  loading,
  error,
  employeeId,
  collaborators,
  onRetry,
}: Readonly<{
  resource?: ResourceResponse
  loading: boolean
  error: string
  employeeId?: number
  collaborators: number
  onRetry: () => void
}>) {
  if (loading) return <p className="users-edit__muted">Cargando el registro de empleado…</p>
  if (error) return <div className="users-edit__catalog-error" role="alert"><p>{error}</p><Button variant="secondary" onClick={onRetry}>Reintentar</Button></div>
  if (!resource) return <p className="users-edit__muted">No se encontró el registro de empleado {employeeId}.</p>
  return (
    <>
      <p className="users-edit__muted">
        Su registro como empleado en NPD Resource Planner. Es líder NPD de {collaborators} {collaborators === 1 ? 'colaborador' : 'colaboradores'}.
      </p>
      <Field id="planner-employee-name" label="Nombre de empleado" value={resource.name} disabled />
      <p className="users-edit__muted">Es el mismo nombre de su usuario: si se cambia en la pestaña Usuario de la app.</p>
      <div className="users-edit__employee-fields users-edit__employee-fields--readonly">
        <Field id="planner-employee-number" label="N° de empleado" value={resource.employeeNumber} disabled />
        <Field id="planner-employee-gender" label="Género" value={resource.gender?.name ?? ''} disabled />
        <Field id="planner-employee-position" label="Posición en Infosgroup" value={resource.position?.name ?? ''} disabled />
        <Field id="planner-employee-work-mode" label="Modalidad laboral" value={resource.workMode?.name ?? ''} disabled />
        <Field id="planner-employee-hire-date" label="Fecha de inicio de contrato" value={fromIsoDate(resource.hireDate)} disabled />
        <Field id="planner-employee-status" label="Estado" value={resource.status.label} disabled />
      </div>
      <p className="users-edit__hint">
        Proyecto, líder NPD, puesto y el resto de datos se editan en su registro completo. <a href="/recursos">Editar registro completo en Recursos</a>
      </p>
    </>
  )
}

function ErrorBanner({
  error,
  onRetry,
}: Readonly<{ error: { title: string; detail: string }; onRetry?: () => void }>) {
  return (
    <div className="users-edit__error" role="alert">
      <span><strong>{error.title}.</strong> {error.detail}</span>
      {onRetry && <Button variant="secondary" onClick={onRetry}>Reintentar</Button>}
    </div>
  )
}

function catalogOptions(items: Catalogs['genders'] | undefined, placeholder: string): Array<{ value: string; label: string }> {
  return [{ value: '', label: placeholder }, ...(items ?? []).map((item) => ({ value: String(item.id), label: item.name }))]
}

function formatCreatedAt(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value)
  return Number.isNaN(date.getTime()) ? value : DATE_FORMAT.format(date)
}

function formatLastAccess(value: string | null): string {
  if (!value) return 'Nunca'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const dateKey = localDateKey(date)
  const today = todayIso()
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  const label = dateKey === today
    ? 'Hoy'
    : dateKey === localDateKey(yesterday)
      ? 'Ayer'
      : DATE_FORMAT.format(date)
  return `${label}, ${TIME_FORMAT.format(date)}`
}

function stateLabel(state: User['state']): string {
  return state === 'ACTIVE' ? 'Activo' : 'Pendiente'
}

function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
}

function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
