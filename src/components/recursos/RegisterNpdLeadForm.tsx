import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { Field } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { AlertIcon, FolderIcon } from '../icons'
import { ErrorSummary } from './RegisterResourceForm'
import { getResourcesApi } from '../../services/resources'
import { ApiRequestError } from '../../services/projects.types'
import type { Catalogs, CatalogItem, ResourceResponse } from '../../services/resources.types'
import { formatDateInput } from '../../utils/dates'
import {
  apiFieldErrors,
  EMPTY_RESOURCE_FORM,
  fieldId,
  orderedErrorFields,
  toNpdLeadRequest,
  validateNpdLeadForm,
  type FieldErrors,
  type ResourceFormValues,
} from './resourceForm'
import './RegisterResourcePage.css'

interface RegisterNpdLeadFormProps {
  onSaved: (resource: ResourceResponse) => void
  onCancel: () => void
}

/** 409 NPD_LEAD_EMPLOYEE_EXISTS (HU-01 CA-19): who already has the N° or the email, and why */
interface ExistingEmployee {
  id?: number
  name: string
  reason: string
  detail: string
}

const SAVE_FAILED = 'No se pudo registrar el líder NPD y no se guardó nada. Intenta de nuevo.'

/** An NPD lead starts Activo or with Licencia, never on Baja (HU-01 CA-18) */
const STATUSES = [
  { value: 'ACTIVO', label: 'Activo' },
  { value: 'LICENCIA', label: 'Licencia' },
]

const EXISTING_TITLE: Record<string, string> = {
  ALREADY_NPD_LEAD: 'Ya está registrado como líder NPD',
  NOT_NPD_LEAD: 'Ya tiene un registro de empleado',
  TERMINATED: 'Está de Baja',
}

function toOptions(items: readonly CatalogItem[] | undefined, placeholder: string) {
  return [{ value: '', label: placeholder }, ...(items ?? []).map((item) => ({ value: String(item.id), label: item.name }))]
}

/** What the API answered: an existing employee to open, field errors, or a general message */
function describeError(cause: unknown): { existing?: ExistingEmployee; errors?: FieldErrors; generalError?: string } {
  if (!(cause instanceof ApiRequestError)) return { generalError: SAVE_FAILED }
  if (cause.code === 'NPD_LEAD_EMPLOYEE_EXISTS') {
    return {
      existing: {
        id: cause.existingResourceId,
        name: cause.existingResourceName ?? '',
        reason: cause.reason ?? 'NOT_NPD_LEAD',
        detail: cause.detail,
      },
    }
  }
  if (cause.status === 400 && cause.errors?.length) return { errors: apiFieldErrors(cause.errors) }
  if (cause.status === 403) return { generalError: 'Tu perfil no tiene permiso para registrar líderes NPD.' }
  return { generalError: cause.status === 400 || cause.status === 503 ? cause.detail : SAVE_FAILED }
}

/**
 * HU-01 CA-19: the person already has an employee record. A lead or a collaborator can be opened
 * («Ver su registro», where a collaborator is marked as NPD lead); someone on Baja cannot be registered.
 */
function ExistingEmployeeModal({ existing, onClose }: Readonly<{ existing: ExistingEmployee; onClose: () => void }>) {
  const canOpen = existing.id !== undefined && existing.reason !== 'TERMINATED'
  return (
    <Modal open title={EXISTING_TITLE[existing.reason] ?? 'Ya existe un registro de empleado'} onClose={onClose}>
      <p>{existing.detail}</p>
      {existing.reason === 'NOT_NPD_LEAD' && (
        <p className="resource-form__help">Ábrelo y marca «Es Líder NPD» para poder elegirlo como líder.</p>
      )}
      <div className="ui-modal__actions">
        <Button variant="secondary" onClick={onClose}>Cerrar</Button>
        {canOpen && (
          <a className="ui-button ui-button--primary" href={`/recursos/${existing.id}/editar`}><span>Ver su registro</span></a>
        )}
      </div>
    </Modal>
  )
}

const OUTCOMES: Array<[chip: string, text: string]> = [
  ['Líder NPD', 'Se puede elegir en «Líder NPD» al guardar'],
  ['Sin proyecto', 'No cuenta como colaborador «Sin proyecto»'],
  ['Sin usuario', 'Sin cuenta, contraseña ni correo'],
  ['Auditoría', 'Quién, cuándo, valores iniciales y la marca'],
]

/** «Así quedará registrado»: the side summary of the mockup */
function NpdLeadPreview({ name, employeeNumber, status }: Readonly<{ name: string; employeeNumber: string; status: string }>) {
  const statusLabel = STATUSES.find((option) => option.value === status)?.label ?? 'Activo'
  return (
    <aside className="roster-preview" aria-labelledby="npd-lead-preview-title">
      <h2 id="npd-lead-preview-title">Así quedará registrado</h2>
      <div className="resource-form__chosen">
        <span className="resource-form__chosen-icon"><FolderIcon /></span>
        <div>
          <strong>{name.trim() || 'Nombre del líder'}</strong>
          <small>N° {employeeNumber.trim() || '—'} · {statusLabel}</small>
        </div>
        <Chip tone="info">Líder NPD</Chip>
      </div>
      <ul className="npd-lead-preview__list">
        {OUTCOMES.map(([chip, text]) => (
          <li key={chip}><Chip>{chip}</Chip> <span>{text}</span></li>
        ))}
      </ul>
    </aside>
  )
}

/**
 * «Registrar Líder NPD» (SCRUM-242, HU-01 CA-16 to CA-20): only the employee record of an NPD lead,
 * without project, lead of their own, platform user or email.
 */
export function RegisterNpdLeadForm({ onSaved, onCancel }: Readonly<RegisterNpdLeadFormProps>) {
  const [values, setValues] = useState<ResourceFormValues>(EMPTY_RESOURCE_FORM)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [generalError, setGeneralError] = useState('')
  const [showSummary, setShowSummary] = useState(false)
  const [saving, setSaving] = useState(false)
  const [catalogs, setCatalogs] = useState<Catalogs>()
  const [catalogsError, setCatalogsError] = useState(false)
  const [existing, setExisting] = useState<ExistingEmployee>()
  const summaryRef = useRef<HTMLDivElement>(null)

  const loadCatalogs = () => {
    void getResourcesApi()
      .then((api) => api.getCatalogs())
      .then((loaded) => {
        setCatalogs(loaded)
        setCatalogsError(false)
      })
      .catch(() => setCatalogsError(true))
  }

  useEffect(loadCatalogs, [])

  useEffect(() => {
    if (showSummary) summaryRef.current?.focus()
  }, [showSummary])

  function update<K extends keyof ResourceFormValues>(key: K, value: ResourceFormValues[K]): void {
    setValues((previous) => ({ ...previous, [key]: value }))
    setErrors((previous) => {
      if (!(key in previous)) return previous
      const next = { ...previous }
      delete next[key]
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (saving) return
    setGeneralError('')
    setShowSummary(false)
    const validation = validateNpdLeadForm(values)
    setErrors(validation)
    if (Object.keys(validation).length > 0) {
      window.setTimeout(() => setShowSummary(true), 0)
      return
    }
    setSaving(true)
    try {
      onSaved(await (await getResourcesApi()).registerNpdLead(toNpdLeadRequest(values)))
    } catch (cause) {
      const outcome = describeError(cause)
      if (outcome.existing) {
        setExisting(outcome.existing)
      } else {
        if (outcome.errors) setErrors(outcome.errors)
        if (outcome.generalError) setGeneralError(outcome.generalError)
        window.setTimeout(() => setShowSummary(true), 0)
      }
    } finally {
      setSaving(false)
    }
  }

  const fieldProps = (path: string) => ({
    id: fieldId(path),
    state: errors[path] ? 'error' as const : 'default' as const,
    error: errors[path],
  })
  const errorFields = orderedErrorFields(errors)

  return (
    <>
      {showSummary && (errorFields.length > 0 || generalError) && (
        <ErrorSummary errorFields={errorFields} generalError={generalError} summaryRef={summaryRef} />
      )}
      {catalogsError && (
        <div className="resource-form__summary" role="alert">
          <AlertIcon />
          <p>No se pudieron cargar las listas del formulario.</p>
          <Button variant="secondary" onClick={loadCatalogs}>Reintentar</Button>
        </div>
      )}

      <div className="resource-form__layout">
        <form className="resource-form__card" noValidate onSubmit={(event) => void handleSubmit(event)} aria-label="Registrar Líder NPD">
          <section className="resource-form__section" aria-labelledby="npd-lead-data">
            <h2 id="npd-lead-data">Datos del colaborador</h2>
            <p className="resource-form__hint">
              Solo los datos obligatorios de su registro de empleado y su correo, que es opcional. El resto se completa
              después en Recursos.
            </p>
            <div className="resource-form__grid">
              <div>
                <Field {...fieldProps('employeeNumber')} label="N° de empleado *" value={values.employeeNumber} onChange={(event) => update('employeeNumber', event.target.value)} />
                <p className="resource-form__help">Si el N° o el correo ya son de un empleado, no se duplica: te mostramos su registro.</p>
              </div>
              <div className="resource-form__span-2">
                <Field {...fieldProps('name')} label="Nombre de empleado *" value={values.name} onChange={(event) => update('name', event.target.value)} />
              </div>
              <div>
                <Field {...fieldProps('email')} label="Correo del recurso" placeholder="nombre@infosgroup.com" value={values.email} onChange={(event) => update('email', event.target.value)} />
                <p className="resource-form__help">Opcional. No se le envía ningún correo.</p>
              </div>
              <Field {...fieldProps('positionId')} label="Posición en Infosgroup *" type="select" value={values.positionId} onChange={(event) => update('positionId', event.target.value)} options={toOptions(catalogs?.positions, 'Selecciona una posición')} />
              <Field {...fieldProps('workModeId')} label="Modalidad laboral *" type="select" value={values.workModeId} onChange={(event) => update('workModeId', event.target.value)} options={toOptions(catalogs?.workModes, 'Selecciona una modalidad')} />
              <Field {...fieldProps('genderId')} label="Género *" type="select" value={values.genderId} onChange={(event) => update('genderId', event.target.value)} options={toOptions(catalogs?.genders, 'Selecciona un género')} />
              <div>
                <Field {...fieldProps('hireDate')} label="Fecha de inicio de contrato *" placeholder="dd/mm/aaaa" value={values.hireDate} onChange={(event) => update('hireDate', formatDateInput(event.target.value))} />
                <p className="resource-form__help">Día en que entró a Infosgroup.</p>
              </div>
              <Field {...fieldProps('status')} label="Estado *" type="select" value={values.status} onChange={(event) => update('status', event.target.value as ResourceFormValues['status'])} options={STATUSES} />
            </div>
          </section>

          <section className="resource-form__section" aria-labelledby="npd-lead-registration">
            <h2 id="npd-lead-registration">Registro como Líder NPD</h2>
            <p className="resource-form__hint">
              Solo se crea su registro de empleado, marcado como Líder NPD. Su proyecto, su propio líder NPD y el resto de
              datos se completan después editando su registro en Recursos.
            </p>
            <ul className="npd-lead-preview__list">
              <li><strong>Sin proyecto ni líder NPD propio.</strong> <span>No cuenta como colaborador «Sin proyecto».</span></li>
              <li><strong>Sin usuario de la plataforma.</strong> <span>No se crea cuenta ni contraseña y no se le envía ningún correo.</span></li>
              <li><strong>Disponible como Líder NPD.</strong> <span>Se puede elegir en el selector «Líder NPD» en cuanto guardes.</span></li>
            </ul>
          </section>

          <footer className="resource-form__actions">
            <p>Queda en la auditoría con tu usuario, la fecha, los valores iniciales y la marca Líder NPD.</p>
            <div>
              <Button variant="secondary" onClick={onCancel}>Cancelar</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Registrando…' : 'Registrar Líder NPD'}</Button>
            </div>
          </footer>
        </form>
        <NpdLeadPreview name={values.name} employeeNumber={values.employeeNumber} status={values.status} />
      </div>

      {existing && <ExistingEmployeeModal existing={existing} onClose={() => setExisting(undefined)} />}
    </>
  )
}
