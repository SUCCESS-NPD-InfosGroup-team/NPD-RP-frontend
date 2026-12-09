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
import { resourcesApi } from '../../services/resources.api'
import { ApiRequestError } from '../../services/projects.types'
import './LogEntryDrawer.css'

const FALLBACK_TALENT_REVIEWS: readonly TalentReviewOption[] = [
  { id: 1, name: 'No cumple expectativas' },
  { id: 2, name: 'Cumple expectativas' },
  { id: 3, name: 'Supera expectativas' },
]

const INCIDENT_TYPE_OPTIONS: ReadonlyArray<{ value: IncidentType; label: string }> = [
  { value: 'ATTENDANCE', label: 'Asistencia' },
  { value: 'CONDUCT', label: 'Conducta' },
  { value: 'WORK_QUALITY', label: 'Calidad del trabajo' },
  { value: 'OTHER', label: 'Otro' },
]

const INCIDENT_SEVERITY_OPTIONS: ReadonlyArray<{ value: IncidentSeverity; label: string }> = [
  { value: 'LOW', label: 'Baja' },
  { value: 'MEDIUM', label: 'Media' },
  { value: 'HIGH', label: 'Alta' },
]

interface LogEntryDrawerProps {
  open: boolean
  resourceId: string
  resourceName: string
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
  summary,
  onClose,
  onSaved,
}: Readonly<Omit<LogEntryDrawerProps, 'open'>>) {
  const defaultKind: EvaluationKind = summary?.probationEvaluation.done === false ? 'PROBATION' : 'ADDITIONAL'
  const [entryType, setEntryType] = useState<'EVALUATION' | 'RECOGNITION' | 'INCIDENT'>('EVALUATION')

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

  const [fieldError, setFieldError] = useState<string>('')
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

  function handleSelectType(nextType: 'EVALUATION' | 'RECOGNITION' | 'INCIDENT') {
    setEntryType(nextType)
    setFieldError('')
    setSubmitError('')
  }

  function getNoticeText(): string {
    if (entryType === 'RECOGNITION') {
      return 'Información restringida: registra los reconocimientos reportados por los líderes NPD y se asocian a tu usuario y fecha actual.'
    }
    if (entryType === 'INCIDENT') {
      return 'Información restringida: registra los incidentes reportados por los líderes NPD y se asocian a tu usuario y fecha actual.'
    }
    return 'Información restringida: registra las evaluaciones reportadas por los líderes NPD y se asocian a tu usuario y fecha actual.'
  }

  function getSubmitButtonLabel(): string {
    if (submitting) return 'Guardando…'
    if (entryType === 'RECOGNITION') return 'Guardar reconocimiento'
    if (entryType === 'INCIDENT') return 'Guardar incidente'
    return 'Guardar evaluación'
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setFieldError('')
    setSubmitError('')

    if (entryType === 'RECOGNITION') {
      const trimmedTitle = recognitionTitle.trim()
      const trimmedDescription = recognitionDescription.trim()

      if (!trimmedTitle) {
        setFieldError('Ingresa el título del reconocimiento.')
        return
      }
      if (trimmedTitle.length > 50) {
        setFieldError('El título puede tener hasta 50 caracteres.')
        return
      }
      if (!trimmedDescription) {
        setFieldError('Ingresa la descripción del reconocimiento.')
        return
      }
      if (trimmedDescription.length > 200) {
        setFieldError('La descripción puede tener hasta 200 caracteres.')
        return
      }

      setSubmitting(true)
      try {
        const api = await getHistoryApi()
        await api.createRecognition(resourceId, {
          title: trimmedTitle,
          description: trimmedDescription,
        })
        onSaved()
        onClose()
      } catch (error: unknown) {
        if (error instanceof ApiRequestError) {
          setSubmitError(error.detail || 'No se pudo guardar el reconocimiento.')
        } else if (error instanceof Error && error.message) {
          setSubmitError(error.message)
        } else {
          setSubmitError('No se pudo guardar el reconocimiento.')
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    if (entryType === 'INCIDENT') {
      const trimmedTitle = incidentTitle.trim()
      const trimmedDescription = incidentDescription.trim()

      if (!trimmedTitle) {
        setFieldError('Ingresa el título del incidente.')
        return
      }
      if (trimmedTitle.length > 50) {
        setFieldError('El título puede tener hasta 50 caracteres.')
        return
      }
      if (!incidentType) {
        setFieldError('Selecciona el tipo de incidente.')
        return
      }
      if (!incidentSeverity) {
        setFieldError('Selecciona la severidad.')
        return
      }
      if (!trimmedDescription) {
        setFieldError('Ingresa la descripción del incidente.')
        return
      }
      if (trimmedDescription.length > 200) {
        setFieldError('La descripción puede tener hasta 200 caracteres.')
        return
      }

      setSubmitting(true)
      try {
        const api = await getHistoryApi()
        await api.createIncident(resourceId, {
          title: trimmedTitle,
          type: incidentType,
          severity: incidentSeverity,
          description: trimmedDescription,
        })
        onSaved()
        onClose()
      } catch (error: unknown) {
        if (error instanceof ApiRequestError) {
          setSubmitError(error.detail || 'No se pudo guardar el incidente.')
        } else if (error instanceof Error && error.message) {
          setSubmitError(error.message)
        } else {
          setSubmitError('No se pudo guardar el incidente.')
        }
      } finally {
        setSubmitting(false)
      }
      return
    }

    const parsedTalentId = Number(talentReviewId)
    const parsedRating = Number(rating)

    if (!talentReviewId || !Number.isInteger(parsedTalentId) || parsedTalentId <= 0) {
      setFieldError('Selecciona un resultado de Talent Review.')
      return
    }
    if (!rating || !Number.isInteger(parsedRating) || parsedRating < 1 || parsedRating > 5) {
      setFieldError('Selecciona una calificación válida entre 1 y 5.')
      return
    }
    if (description.trim().length > 500) {
      setFieldError('Los comentarios no pueden superar los 500 caracteres.')
      return
    }

    setSubmitting(true)
    try {
      const api = await getHistoryApi()
      await api.createEvaluation(resourceId, {
        kind,
        talentReviewId: parsedTalentId,
        rating: parsedRating,
        feedbackSource: feedbackSource.trim() || null,
        description: description.trim() || null,
      })
      onSaved()
      onClose()
    } catch (error: unknown) {
      if (error instanceof ApiRequestError) {
        setSubmitError(error.detail || 'No se pudo guardar la evaluación.')
      } else if (error instanceof Error && error.message) {
        setSubmitError(error.message)
      } else {
        setSubmitError('No se pudo guardar la evaluación.')
      }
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
                    value={talentReviewId}
                    onChange={(e) => setTalentReviewId(e.target.value)}
                  >
                    <option value="">Selecciona una opción</option>
                    {talentReviews.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="eval-rating">Calificación (1 a 5) *</label>
                  <select
                    id="eval-rating"
                    value={rating}
                    onChange={(e) => setRating(e.target.value)}
                  >
                    <option value="">Selecciona calificación</option>
                    <option value="1">1 — Muy bajo</option>
                    <option value="2">2 — Bajo</option>
                    <option value="3">3 — Aceptable</option>
                    <option value="4">4 — Alto</option>
                    <option value="5">5 — Sobresaliente</option>
                  </select>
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
                    rows={4}
                    placeholder="Resumen de la retroalimentación reportada..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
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
                    type="text"
                    maxLength={50}
                    placeholder="Ej. Liderazgo en liberación crítica"
                    value={recognitionTitle}
                    onChange={(e) => setRecognitionTitle(e.target.value)}
                  />
                  <small className="log-entry-drawer__hint">
                    Máximo 50 caracteres ({recognitionTitle.trim().length}/50).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="recognition-description">Descripción *</label>
                  <textarea
                    id="recognition-description"
                    rows={4}
                    maxLength={200}
                    placeholder="Detalle del reconocimiento reportado por el líder NPD..."
                    value={recognitionDescription}
                    onChange={(e) => setRecognitionDescription(e.target.value)}
                  />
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
                    type="text"
                    maxLength={50}
                    placeholder="Ej. Ausencia sin aviso en jornada con el cliente"
                    value={incidentTitle}
                    onChange={(e) => setIncidentTitle(e.target.value)}
                  />
                  <small className="log-entry-drawer__hint">
                    Máximo 50 caracteres ({incidentTitle.trim().length}/50).
                  </small>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-type">Tipo de incidente *</label>
                  <select
                    id="incident-type"
                    value={incidentType}
                    onChange={(e) => setIncidentType(e.target.value as IncidentType | '')}
                  >
                    <option value="">Selecciona el tipo de incidente</option>
                    {INCIDENT_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-severity">Severidad *</label>
                  <select
                    id="incident-severity"
                    value={incidentSeverity}
                    onChange={(e) => setIncidentSeverity(e.target.value as IncidentSeverity | '')}
                  >
                    <option value="">Selecciona la severidad</option>
                    {INCIDENT_SEVERITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="log-entry-drawer__field">
                  <label htmlFor="incident-description">Descripción *</label>
                  <textarea
                    id="incident-description"
                    rows={4}
                    maxLength={200}
                    placeholder={
                      incidentType === 'OTHER'
                        ? 'Explica el tipo de incidente y el detalle reportado por el líder NPD...'
                        : 'Detalle del incidente reportado por el líder NPD...'
                    }
                    value={incidentDescription}
                    onChange={(e) => setIncidentDescription(e.target.value)}
                  />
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

            {fieldError && (
              <p className="log-entry-drawer__error" role="alert">
                {fieldError}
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
            <Button type="submit" disabled={submitting}>
              {getSubmitButtonLabel()}
            </Button>
          </footer>
        </form>
      </dialog>
    </div>
  )
}