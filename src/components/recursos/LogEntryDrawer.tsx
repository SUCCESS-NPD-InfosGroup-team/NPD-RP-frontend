import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { XIcon } from '../icons'
import { getHistoryApi } from '../../services/history'
import type {
  EvaluationKind,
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
  const [kind, setKind] = useState<EvaluationKind>(defaultKind)
  const [talentReviews, setTalentReviews] = useState<readonly TalentReviewOption[]>(FALLBACK_TALENT_REVIEWS)
  const [talentReviewId, setTalentReviewId] = useState<string>('')
  const [rating, setRating] = useState<string>('')
  const [feedbackSource, setFeedbackSource] = useState<string>('')
  const [description, setDescription] = useState<string>('')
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    setFieldError('')
    setSubmitError('')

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
              Información restringida: registra las evaluaciones reportadas por los líderes NPD y se asocian a tu usuario y fecha actual.
            </p>

            <div className="log-entry-drawer__type-selector" role="group" aria-label="Tipo de registro">
              <button
                type="button"
                className={`log-entry-drawer__type-btn${entryType === 'EVALUATION' ? ' is-active' : ''}`}
                aria-pressed={entryType === 'EVALUATION'}
                onClick={() => setEntryType('EVALUATION')}
              >
                Evaluación
              </button>
              <button
                type="button"
                className="log-entry-drawer__type-btn"
                disabled
                title="Próximamente (SCRUM-197)"
              >
                Reconocimiento
              </button>
              <button
                type="button"
                className="log-entry-drawer__type-btn"
                disabled
                title="Próximamente (SCRUM-252)"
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
              {submitting ? 'Guardando…' : 'Guardar evaluación'}
            </Button>
          </footer>
        </form>
      </dialog>
    </div>
  )
}