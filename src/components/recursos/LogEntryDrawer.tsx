import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { XIcon } from '../icons'
import { getHistoryApi } from '../../services/history'
import type {
  EvaluationKind,
  IncidentSeverity,
  IncidentType,
  TalentReviewOption,
  TimelineSummary,
} from '../../services/history.types'
import { INCIDENT_SEVERITY_LABELS, INCIDENT_TYPE_LABELS } from '../../services/history.labels'
import { resourcesApi } from '../../services/resources.api'
import { ApiRequestError } from '../../services/projects.types'
import './LogEntryDrawer.css'

const FALLBACK_TALENT_REVIEWS: readonly TalentReviewOption[] = [
  { id: 1, name: 'No cumple expectativas' },
  { id: 2, name: 'Cumple expectativas' },
  { id: 3, name: 'Supera expectativas' },
]

const INCIDENT_TYPE_OPTIONS = Object.entries(INCIDENT_TYPE_LABELS).map(([value, label]) => ({
  value: value as IncidentType,
  label,
}))

const INCIDENT_SEVERITY_OPTIONS = Object.entries(INCIDENT_SEVERITY_LABELS).map(([value, label]) => ({
  value: value as IncidentSeverity,
  label,
}))

type EntryType = 'EVALUATION' | 'RECOGNITION' | 'INCIDENT'

/** Ids de los controles del formulario, en el orden en que aparecen (el foco va al primero con error) */
const FIELD_ORDER = [
  'eval-talent-review',
  'eval-rating',
  'eval-description',
  'recognition-title',
  'recognition-description',
  'incident-title',
  'incident-type',
  'incident-severity',
  'incident-description',
] as const

type FieldId = (typeof FIELD_ORDER)[number]
type FieldErrors = Partial<Record<FieldId, string>>

/** Campos que devuelve el backend en un 400 → control del formulario */
const API_FIELD_MAP: Readonly<Record<EntryType, Readonly<Record<string, FieldId>>>> = {
  EVALUATION: {
    talentReviewId: 'eval-talent-review',
    rating: 'eval-rating',
    description: 'eval-description',
  },
  RECOGNITION: {
    title: 'recognition-title',
    description: 'recognition-description',
  },
  INCIDENT: {
    title: 'incident-title',
    type: 'incident-type',
    severity: 'incident-severity',
    description: 'incident-description',
  },
}

const SAVE_FALLBACK: Readonly<Record<EntryType, string>> = {
  EVALUATION: 'No se pudo guardar la evaluación.',
  RECOGNITION: 'No se pudo guardar el reconocimiento.',
  INCIDENT: 'No se pudo guardar el incidente.',
}

export const TERMINATED_NOTICE = 'No se pueden registrar entradas: el colaborador está de Baja.'

interface LogEntryDrawerProps {
  open: boolean
  resourceId: string
  resourceName: string
  /** Colaborador de Baja: el panel se abre con los campos bloqueados (SCRUM-61 CA-07) */
  isTerminated?: boolean
  summary?: TimelineSummary
  onClose: () => void
  onSaved: () => void
}

export function LogEntryDrawer({ open, ...props }: Readonly<LogEntryDrawerProps>) {
  return open ? <LogEntryPanel {...props} /> : null
}

function LogEntryPanel({
  resourceId,
  resourceName,
  isTerminated = false,
  summary,
  onClose,
  onSaved,
}: Readonly<Omit<LogEntryDrawerProps, 'open'>>) {
  const defaultKind: EvaluationKind = summary?.probationEvaluation.done === false ? 'PROBATION' : 'ADDITIONAL'
  const [entryType, setEntryType] = useState<EntryType>('EVALUATION')

  // Estado de Evaluación
  const [kind, setKind] = useState<EvaluationKind>(defaultKind)
  const [talentReviews, setTalentReviews] = useState<readonly TalentReviewOption[]>(FALLBACK_TALENT_REVIEWS)
  const [talentReviewId, setTalentReviewId] = useState<string>('')
  const [rating, setRating] = useState<string>('')
  const [feedbackSource, setFeedbackSource] = useState<string>('')
  const [description, setDescription] = useState<string>('')

  // Estado de Reconocimiento (SCRUM-197 / HU-02)
  const [recognitionTitle, setRecognitionTitle] = useState<string>('')
  const [recognitionDescription, setRecognitionDescription] = useState<string>('')

  // Estado de Incidente (SCRUM-252 / SCRUM-251)
  const [incidentTitle, setIncidentTitle] = useState<string>('')
  const [incidentType, setIncidentType] = useState<IncidentType | ''>('')
  const [incidentSeverity, setIncidentSeverity] = useState<IncidentSeverity | ''>('')
  const [incidentDescription, setIncidentDescription] = useState<string>('')

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string>('')
  const [submitting, setSubmitting] = useState<boolean>(false)
  const closeRef = useRef<HTMLButtonElement>(null)

  const todayFormatted = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date())

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, submitting])

  useEffect(() => {
    let active = true
    void resourcesApi
      .getCatalogs()
      .then((catalogs) => {
        if (active && Array.isArray(catalogs.talentReviews) && catalogs.talentReviews.length > 0) {
          setTalentReviews(catalogs.talentReviews)
        }
      })
      .catch(() => {
        // Conserva el catálogo base si el endpoint aún no responde en el entorno
      })
    return () => {
      active = false
    }
  }, [])

  function handleSelectType(nextType: EntryType) {
    setEntryType(nextType)
    setFieldErrors({})
    setSubmitError('')
  }

  function getNoticeText(): string {
    if (entryType === 'RECOGNITION') {
      return 'Información restringida: registra los reconocimientos reportados por los líderes NPD y se asocian a tu usuario y fecha actual.'
    }
    if (entryType === 'INCIDENT') {
      return 'Información restringida: registra los incidentes reportados por los líderes NPD y se asocian a tu usuario y fecha actual. Cada consulta de un incidente queda registrada en la auditoría con el usuario y la fecha.'
    }
    return 'Información restringida: registra las evaluaciones reportadas por los líderes NPD y se asocian a tu usuario y fecha actual.'
  }

  function getSubmitButtonLabel(): string {
    if (submitting) return 'Guardando…'
    if (entryType === 'RECOGNITION') return 'Guardar reconocimiento'
    if (entryType === 'INCIDENT') return 'Guardar incidente'
    return 'Guardar evaluación'
  }

  const invalidCount = Object.keys(fieldErrors).length

  function clearFieldError(fieldId: FieldId): void {
    setFieldErrors((current) => {
      if (!current[fieldId]) return current
      const next = { ...current }
      delete next[fieldId]
      return next
    })
  }

  function fieldProps(fieldId: FieldId) {
    const message = fieldErrors[fieldId]
    return message
      ? { 'aria-invalid': true as const, 'aria-describedby': `${fieldId}-error`, className: 'is-invalid' }
      : {}
  }

  function renderFieldError(fieldId: FieldId) {
    const message = fieldErrors[fieldId]
    return message ? (
      <small id={`${fieldId}-error`} className="log-entry-drawer__field-error">
        {message}
      </small>
    ) : null
  }

  function showFieldErrors(errors: FieldErrors): boolean {
    const firstField = FIELD_ORDER.find((fieldId) => errors[fieldId])
    if (!firstField) return false
    setFieldErrors(errors)
    document.getElementById(firstField)?.focus()
    return true
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {}
    if (entryType === 'RECOGNITION') {
      const title = recognitionTitle.trim()
      const text = recognitionDescription.trim()
      if (!title) errors['recognition-title'] = 'Ingresa el título del reconocimiento.'
      else if (title.length > 50) errors['recognition-title'] = 'El título puede tener hasta 50 caracteres.'
      if (!text) errors['recognition-description'] = 'Ingresa la descripción del reconocimiento.'
      else if (text.length > 200) errors['recognition-description'] = 'La descripción puede tener hasta 200 caracteres.'
      return errors
    }
    if (entryType === 'INCIDENT') {
      const title = incidentTitle.trim()
      const text = incidentDescription.trim()
      if (!title) errors['incident-title'] = 'Ingresa el título del incidente.'
      else if (title.length > 50) errors['incident-title'] = 'El título puede tener hasta 50 caracteres.'
      if (!incidentType) errors['incident-type'] = 'Selecciona el tipo de incidente.'
      if (!incidentSeverity) errors['incident-severity'] = 'Selecciona la severidad.'
      if (!text) errors['incident-description'] = 'Ingresa la descripción del incidente.'
      else if (text.length > 200) errors['incident-description'] = 'La descripción puede tener hasta 200 caracteres.'
      return errors
    }
    const parsedTalentId = Number(talentReviewId)
    const parsedRating = Number(rating)
    if (!talentReviewId || !Number.isInteger(parsedTalentId) || parsedTalentId <= 0) {
      errors['eval-talent-review'] = 'Selecciona un resultado de Talent Review.'
    }
    if (!rating || !Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      errors['eval-rating'] = 'Selecciona una calificación válida entre 1 y 5.'
    }
    if (description.trim().length > 500) {
      errors['eval-description'] = 'Los comentarios no pueden superar los 500 caracteres.'
    }
    return errors
  }

  function handleSaveError(error: unknown, fallback: string): void {
    if (error instanceof ApiRequestError) {
      if (error.status === 400 && error.errors?.length) {
        const fieldMap = API_FIELD_MAP[entryType]
        const errors: FieldErrors = {}
        for (const item of error.errors) {
          const fieldId = fieldMap[item.field]
          if (fieldId) errors[fieldId] ??= item.message
        }
        // El resumen «Corrige los N campos marcados» ya acompaña a los campos
        if (showFieldErrors(errors)) return
      }
      setSubmitError(error.detail || fallback)
    } else if (error instanceof Error && error.message) {
      setSubmitError(error.message)
    } else {
      setSubmitError(fallback)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setFieldErrors({})
    setSubmitError('')

    if (isTerminated) return
    if (showFieldErrors(validate())) return

    setSubmitting(true)
    try {
      const api = await getHistoryApi()
      if (entryType === 'RECOGNITION') {
        await api.createRecognition(resourceId, {
          title: recognitionTitle.trim(),
          description: recognitionDescription.trim(),
        })
      } else if (entryType === 'INCIDENT') {
        await api.createIncident(resourceId, {
          title: incidentTitle.trim(),
          type: incidentType as IncidentType,
          severity: incidentSeverity as IncidentSeverity,
          description: incidentDescription.trim(),
        })
      } else {
        await api.createEvaluation(resourceId, {
          kind,
          talentReviewId: Number(talentReviewId),
          rating: Number(rating),
          feedbackSource: feedbackSource.trim() || null,
          description: description.trim() || null,
        })
      }
      onSaved()
      onClose()
    } catch (error: unknown) {
      handleSaveError(error, SAVE_FALLBACK[entryType])
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="log-entry-drawer__layer">
      <button
        className="log-entry-drawer__backdrop"
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={() => {
          if (!submitting) onClose()
        }}
      />
      <dialog
        open
        className="log-entry-drawer"
        aria-modal="true"
        aria-labelledby="log-entry-drawer-title"
      >
        <header className="log-entry-drawer__header">
          <div>
            <h2 id="log-entry-drawer-title">Registrar entrada</h2>
            <p className="log-entry-drawer__subtitle">{resourceName}</p>
          </div>
          <button
            ref={closeRef}
            className="log-entry-drawer__close"
            type="button"
            aria-label="Cerrar"
            disabled={submitting}
            onClick={onClose}
          >
            <XIcon />
          </button>
        </header>

        <form className="log-entry-drawer__form" onSubmit={(e) => void handleSubmit(e)} noValidate>
          <div className="log-entry-drawer__body">
            <p className="log-entry-drawer__notice" role="note">
              {getNoticeText()}
            </p>

            <div className="log-entry-drawer__type-selector" role="group" aria-label="Tipo de registro">
              <button
                type="button"
                className={`log-entry-drawer__type-btn${entryType === 'EVALUATION' ? ' is-active' : ''}`}
                aria-pressed={entryType === 'EVALUATION'}
                onClick={() => handleSelectType('EVALUATION')}
              >
                Evaluación
              </button>
              <button
                type="button"
                className={`log-entry-drawer__type-btn${entryType === 'RECOGNITION' ? ' is-active' : ''}`}
                aria-pressed={entryType === 'RECOGNITION'}
                onClick={() => handleSelectType('RECOGNITION')}
              >
                Reconocimiento
              </button>
              <button
                type="button"
                className={`log-entry-drawer__type-btn${entryType === 'INCIDENT' ? ' is-active' : ''}`}
                aria-pressed={entryType === 'INCIDENT'}
                onClick={() => handleSelectType('INCIDENT')}
              >
                Incidente
              </button>
            </div>

            {isTerminated && (
              <p className="log-entry-drawer__error log-entry-drawer__terminated" role="alert">
                {TERMINATED_NOTICE}
              </p>
            )}

            <fieldset className="log-entry-drawer__fieldset" disabled={isTerminated}>
            {entryType === 'EVALUATION' && (
              <>
                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-kind">Tipo de evaluación</label>
                  <select
                    id="eval-kind"
                    value={kind}
                    onChange={(e) => setKind(e.target.value as EvaluationKind)}
                  >
                    <option value="PROBATION">Periodo de prueba (3 meses · obligatoria)</option>
                    <option value="ADDITIONAL">Evaluación adicional (opcional)</option>
                  </select>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-talent-review">Talent Review *</label>
                  <select
                    id="eval-talent-review"
                    {...fieldProps('eval-talent-review')}
                    value={talentReviewId}
                    onChange={(e) => {
                      setTalentReviewId(e.target.value)
                      clearFieldError('eval-talent-review')
                    }}
                  >
                    <option value="">Selecciona una opción</option>
                    {talentReviews.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  {renderFieldError('eval-talent-review')}
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-rating">Calificación (1 a 5) *</label>
                  <select
                    id="eval-rating"
                    {...fieldProps('eval-rating')}
                    value={rating}
                    onChange={(e) => {
                      setRating(e.target.value)
                      clearFieldError('eval-rating')
                    }}
                  >
                    <option value="">Selecciona calificación</option>
                    <option value="1">1 — Muy bajo</option>
                    <option value="2">2 — Bajo</option>
                    <option value="3">3 — Aceptable</option>
                    <option value="4">4 — Alto</option>
                    <option value="5">5 — Sobresaliente</option>
                  </select>
                  {renderFieldError('eval-rating')}
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-feedback-source">Fuente de retroalimentación</label>
                  <input
                    id="eval-feedback-source"
                    type="text"
                    placeholder="Ej. Líder NPD / Cliente por correo"
                    value={feedbackSource}
                    onChange={(e) => setFeedbackSource(e.target.value)}
                  />
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-description">Observaciones / Comentarios</label>
                  <textarea
                    id="eval-description"
                    {...fieldProps('eval-description')}
                    rows={4}
                    placeholder="Resumen de la retroalimentación reportada..."
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value)
                      clearFieldError('eval-description')
                    }}
                  />
                  {renderFieldError('eval-description')}
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-date-info">Fecha de registro (informativa)</label>
                  <input
                    id="eval-date-info"
                    type="text"
                    readOnly
                    value={todayFormatted}
                  />
                  <small className="log-entry-drawer__hint">
                    La fecha oficial se asigna automáticamente al guardar en el sistema.
                  </small>
                </div>
              </>
            )}

            {entryType === 'RECOGNITION' && (
              <>
                <div className="log-entry-drawer__field">
                  <label htmlFor="recognition-title">Título *</label>
                  <input
                    id="recognition-title"
                    {...fieldProps('recognition-title')}
                    type="text"
                    maxLength={50}
                    placeholder="Ej. Liderazgo en liberación crítica"
                    value={recognitionTitle}
                    onChange={(e) => {
                      setRecognitionTitle(e.target.value)
                      clearFieldError('recognition-title')
                    }}
                  />
                  {renderFieldError('recognition-title')}
                  <small className="log-entry-drawer__hint">
                    Máximo 50 caracteres ({recognitionTitle.trim().length}/50).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="recognition-description">Descripción *</label>
                  <textarea
                    id="recognition-description"
                    {...fieldProps('recognition-description')}
                    rows={4}
                    maxLength={200}
                    placeholder="Detalle del reconocimiento reportado por el líder NPD..."
                    value={recognitionDescription}
                    onChange={(e) => {
                      setRecognitionDescription(e.target.value)
                      clearFieldError('recognition-description')
                    }}
                  />
                  {renderFieldError('recognition-description')}
                  <small className="log-entry-drawer__hint">
                    Máximo 200 caracteres ({recognitionDescription.trim().length}/200).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="recognition-date-info">Fecha de registro (informativa)</label>
                  <input
                    id="recognition-date-info"
                    type="text"
                    readOnly
                    value={todayFormatted}
                  />
                  <small className="log-entry-drawer__hint">
                    La fecha oficial se asigna automáticamente al guardar en el sistema.
                  </small>
                </div>
              </>
            )}

            {entryType === 'INCIDENT' && (
              <>
                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-title">Título *</label>
                  <input
                    id="incident-title"
                    {...fieldProps('incident-title')}
                    type="text"
                    maxLength={50}
                    placeholder="Ej. Ausencia sin aviso en jornada con el cliente"
                    value={incidentTitle}
                    onChange={(e) => {
                      setIncidentTitle(e.target.value)
                      clearFieldError('incident-title')
                    }}
                  />
                  {renderFieldError('incident-title')}
                  <small className="log-entry-drawer__hint">
                    Máximo 50 caracteres ({incidentTitle.trim().length}/50).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-type">Tipo de incidente *</label>
                  <select
                    id="incident-type"
                    {...fieldProps('incident-type')}
                    value={incidentType}
                    onChange={(e) => {
                      setIncidentType(e.target.value as IncidentType | '')
                      clearFieldError('incident-type')
                    }}
                  >
                    <option value="">Selecciona el tipo de incidente</option>
                    {INCIDENT_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {renderFieldError('incident-type')}
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-severity">Severidad *</label>
                  <select
                    id="incident-severity"
                    {...fieldProps('incident-severity')}
                    value={incidentSeverity}
                    onChange={(e) => {
                      setIncidentSeverity(e.target.value as IncidentSeverity | '')
                      clearFieldError('incident-severity')
                    }}
                  >
                    <option value="">Selecciona la severidad</option>
                    {INCIDENT_SEVERITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  {renderFieldError('incident-severity')}
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-description">Descripción *</label>
                  <textarea
                    id="incident-description"
                    {...fieldProps('incident-description')}
                    rows={4}
                    maxLength={200}
                    placeholder={
                      incidentType === 'OTHER'
                        ? 'Explica el tipo de incidente y el detalle reportado por el líder NPD...'
                        : 'Detalle del incidente reportado por el líder NPD...'
                    }
                    value={incidentDescription}
                    onChange={(e) => {
                      setIncidentDescription(e.target.value)
                      clearFieldError('incident-description')
                    }}
                  />
                  {renderFieldError('incident-description')}
                  <small className="log-entry-drawer__hint">
                    Máximo 200 caracteres ({incidentDescription.trim().length}/200).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-date-info">Fecha de registro (informativa)</label>
                  <input
                    id="incident-date-info"
                    type="text"
                    readOnly
                    value={todayFormatted}
                  />
                  <small className="log-entry-drawer__hint">
                    La fecha oficial se asigna automáticamente al guardar en el sistema.
                  </small>
                </div>
              </>
            )}
            </fieldset>

            {invalidCount > 0 && (
              <p className="log-entry-drawer__error" role="alert">
                {invalidCount === 1 ? 'Corrige el campo marcado.' : `Corrige los ${invalidCount} campos marcados.`}
              </p>
            )}
            {submitError && (
              <p className="log-entry-drawer__error" role="alert">
                {submitError}
              </p>
            )}
          </div>

          <footer className="log-entry-drawer__footer">
            <Button variant="secondary" type="button" disabled={submitting} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting || isTerminated}>
              {getSubmitButtonLabel()}
            </Button>
          </footer>
        </form>
      </dialog>
    </div>
  )
}