import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ClipboardCheck,
  LockKeyhole,
  PencilLine,
  Plus,
  Star,
  TriangleAlert,
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Paginador } from '../../components/ui/Paginador'
import roleChangeIcon from '../../assets/icon/role-change.svg'
import { useAuth } from '../../context/AuthContext'
import { useCollaboratorTimeline } from '../../hooks/useCollaboratorTimeline'
import { useResourceDetail } from '../../hooks/useResourceDetail'
import { ApiRequestError } from '../../services/projects.types'
import type {
  TimelineEntry,
  TimelineEntryType,
  TimelineFilters,
  TimelineSummary,
} from '../../services/history.types'
import { formatDateInput, fromIsoDate, toIsoDate } from '../../utils/dates'
import './CollaboratorTimelinePage.css'
import { LogEntryDrawer, TERMINATED_NOTICE } from '../../components/recursos/LogEntryDrawer'
import { incidentSeverityLabel, incidentTypeLabel } from '../../services/history.labels'

const typeFilters: ReadonlyArray<{
  type: TimelineEntryType | undefined
  label: string
  count: 'all' | 'evaluation' | 'recognition' | 'incident' | 'roleChange'
}> = [
  { type: undefined, label: 'Todos', count: 'all' },
  { type: 'EVALUATION', label: 'Evaluación', count: 'evaluation' },
  { type: 'RECOGNITION', label: 'Reconocimiento', count: 'recognition' },
  { type: 'INCIDENT', label: 'Incidente', count: 'incident' },
  { type: 'ROLE_CHANGE', label: 'Cambio de rol', count: 'roleChange' },
]

export function CollaboratorTimelinePage() {
  const [registerOpen, setRegisterOpen] = useState(false)
  const { resourceId } = useParams()
  const { state } = useLocation()
  const { hasRole } = useAuth()
  const { resource, loading: resourceLoading, error: resourceError, refetch: refetchResource } =
    useResourceDetail(resourceId ?? null)
  const [selectedType, setSelectedType] = useState<TimelineEntryType>()
  const [fromDateInput, setFromDateInput] = useState<string | null>(null)
  const [toDateInput, setToDateInput] = useState<string | null>(null)
  const [page, setPage] = useState(1)
  const [selectedEntryId, setSelectedEntryId] = useState<number | null>(null)

  const fromDate = fromDateInput ? toIsoDate(fromDateInput) : undefined
  const toDate = toDateInput ? toIsoDate(toDateInput) : undefined
  const filters = useMemo<TimelineFilters>(() => ({
    type: selectedType,
    from: fromDate,
    to: toDate,
  }), [fromDate, selectedType, toDate])

  const hasInvalidDate = Boolean((fromDateInput && !fromDate) || (toDateInput && !toDate))
  const rangeIsValid = !hasInvalidDate && (!fromDate || !toDate || fromDate <= toDate)
  const dateError = hasInvalidDate
    ? 'Ingresa una fecha válida en formato dd/mm/aaaa.'
    : rangeIsValid ? '' : 'La fecha «Hasta» no puede ser anterior a «Desde».'
  const {
    timeline,
    timelineLoading,
    timelineError,
    summary,
    summaryLoading,
    summaryError,
    refetchTimeline,
    refetchSummary,
  } = useCollaboratorTimeline(resourceId ?? null, filters, page, rangeIsValid)

  const fromValue = fromDateInput ?? (timeline?.range.from ? fromIsoDate(timeline.range.from) : '')
  const toValue = toDateInput ?? (timeline?.range.to ? fromIsoDate(timeline.range.to) : '')
  const canRetryResource = Boolean(resourceError)

  function changeType(type: TimelineEntryType | undefined): void {
    setPage(1)
    setSelectedType(type)
  }

  function changeFrom(value: string): void {
    setPage(1)
    setFromDateInput(formatDateInput(value))
  }

  function changeTo(value: string): void {
    setPage(1)
    setToDateInput(formatDateInput(value))
  }

  const isTerminated = resource?.status?.code === 'BAJA'
  const resourceName = resource?.name ?? `Recurso #${resourceId ?? ''}`
  const resourceHeading = resource ? `Historial · ${resource.name}` : `Historial · ${resourceName}`
  const employeeNumber = resource?.employeeNumber ?? resourceId
  const initials = getInitials(resource?.name ?? '')
  const resourceSubtitle = resource
    ? [
      `#${employeeNumber}`,
      resource.assignment?.clientRole?.name,
      `Nivel ${resource.level ?? '—'}`,
      resource.assignment?.client?.name,
      resource.assignment?.leader?.name ? `líder ${resource.assignment.leader.name}` : undefined,
    ].filter((part): part is string => Boolean(part)).join(' · ')
    : 'Cargando datos del colaborador…'

  return (
    <section className="collaborator-timeline-page">
      <nav className="collaborator-timeline-page__breadcrumb" aria-label="Migas de pan">
        <Link to="/recursos">Recursos</Link>
        <span aria-hidden="true">›</span>
        <Link to="/recursos" state={state}>{resource ? `${resource.name} #${employeeNumber}` : resourceName}</Link>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Historial</span>
      </nav>

      <header className="collaborator-timeline-page__heading">
        <div className="collaborator-timeline-page__avatar" aria-hidden="true">{initials}</div>
        <div>
          <h1>{resourceHeading}</h1>
          <p>{resourceSubtitle}</p>
        </div>
        {hasRole('operations-administrator') && (
          <Button
            className="collaborator-timeline-page__register-button"
            icon={<Plus aria-hidden="true" />}
            disabled={isTerminated}
            title={isTerminated ? TERMINATED_NOTICE : undefined}
            aria-describedby={isTerminated ? 'register-entry-terminated' : undefined}
            onClick={() => setRegisterOpen(true)}
          >
            Registrar entrada
          </Button>
        )}
        {hasRole('operations-administrator') && isTerminated && (
          <span id="register-entry-terminated" className="collaborator-timeline-page__sr-only">
            {TERMINATED_NOTICE}
          </span>
        )}
      </header>

      {canRetryResource && (
        <div className="collaborator-timeline-page__error" role="alert">
          <p>{errorMessage(resourceError, 'No se pudo cargar el recurso.')}</p>
          <Button variant="secondary" onClick={refetchResource}>Reintentar</Button>
        </div>
      )}

      <div className="collaborator-timeline-page__layout">
        <section className="collaborator-timeline-page__timeline" aria-label="Historial del colaborador">
          <div className="collaborator-timeline-page__filters">
            <div className="collaborator-timeline-page__type-filters" role="group" aria-label="Tipo de entrada">
              {typeFilters.map(({ type, label, count }) => (
                <button
                  key={count}
                  className={`collaborator-timeline-page__type-button${selectedType === type ? ' is-selected' : ''}`}
                  type="button"
                  aria-pressed={selectedType === type}
                  onClick={() => changeType(type)}
                >
                  <span>{label}</span>
                  <strong>{timeline?.counts[count] ?? 0}</strong>
                </button>
              ))}
            </div>
            <label className="collaborator-timeline-page__date-field">
              <span>Desde</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="dd/mm/aaaa"
                maxLength={10}
                autoComplete="off"
                aria-label="Desde"
                value={fromValue}
                onChange={(event) => changeFrom(event.target.value)}
              />
            </label>
            <label className="collaborator-timeline-page__date-field">
              <span>Hasta</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="dd/mm/aaaa"
                maxLength={10}
                autoComplete="off"
                aria-label="Hasta"
                value={toValue}
                onChange={(event) => changeTo(event.target.value)}
              />
            </label>
          </div>

          <div className="collaborator-timeline-page__list-heading">
            <span>
              <strong>{timeline?.page.totalElements ?? 0} {timeline?.page.totalElements === 1 ? 'entrada' : 'entradas'}</strong>
              {timeline && ` entre ${formatShortDate(timeline.range.from)} y ${formatShortDate(timeline.range.to)}`}
            </span>
            <span>Más recientes primero</span>
          </div>

          {dateError && <p className="collaborator-timeline-page__date-error" role="alert">{dateError}</p>}
          {timelineLoading && <p className="collaborator-timeline-page__state" role="status">Cargando historial…</p>}
          {timelineError != null && (
            <div className="collaborator-timeline-page__state collaborator-timeline-page__state--error" role="alert">
              <p>{errorMessage(timelineError, 'No se pudo cargar el historial.')}</p>
              <Button variant="secondary" onClick={refetchTimeline}>Reintentar</Button>
            </div>
          )}
          {!timelineLoading && !timelineError && timeline && timeline.items.length === 0 && (
            <div className="collaborator-timeline-page__empty">
              <strong>{hasActiveFilters(selectedType, fromDate, toDate) ? 'No hay resultados para los filtros seleccionados' : 'Aún no hay historial'}</strong>
              {!hasActiveFilters(selectedType, fromDate, toDate) && (
                <p>Aquí aparecerán las evaluaciones, reconocimientos, incidentes y cambios de rol.</p>
              )}
            </div>
          )}
          {!timelineLoading && !timelineError && timeline && timeline.items.length > 0 && (
            <TimelineEntries
              entries={timeline.items}
              selectedEntryId={selectedEntryId}
              onSelect={setSelectedEntryId}
            />
          )}
          {timeline && timeline.page.totalPages > 1 && (
            <div className="collaborator-timeline-page__pagination">
              <Paginador
                range={pageRange(timeline.page.number, timeline.page.size, timeline.page.totalElements)}
                page={timeline.page.number}
                totalPages={timeline.page.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </section>

        <SummaryPanel
          summary={summary}
          loading={summaryLoading}
          error={summaryError}
          onRetry={refetchSummary}
        />
        </div>
      {resourceLoading && <span className="collaborator-timeline-page__sr-only" role="status">Cargando recurso…</span>}

      {resourceId && (
        <LogEntryDrawer
          open={registerOpen}
          resourceId={resourceId}
          resourceName={resourceName}
          isTerminated={isTerminated}
          summary={summary}
          onClose={() => setRegisterOpen(false)}
          onSaved={() => {
            refetchTimeline()
            refetchSummary()
          }}
        />
      )}
    </section>
  )
}



function TimelineEntries({
  entries,
  selectedEntryId,
  onSelect,
}: Readonly<{
  entries: TimelineEntry[]
  selectedEntryId: number | null
  onSelect: (id: number) => void
}>) {
  const groups = groupByYear(entries)
  return (
    <div className="collaborator-timeline-page__entries">
      {groups.map(({ year, items }) => (
        <section className="collaborator-timeline-page__year-group" key={year} aria-label={`Entradas de ${year}`}>
          <h2>{year}</h2>
          <div className="collaborator-timeline-page__year-entries">
            {items.map((entry) => (
              <TimelineCard
                entry={entry}
                key={entry.id}
                selected={entry.id === selectedEntryId}
                onSelect={() => onSelect(entry.id)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function TimelineCard({
  entry,
  selected,
  onSelect,
}: Readonly<{ entry: TimelineEntry; selected: boolean; onSelect: () => void }>) {
  const icon = entry.type === 'EVALUATION'
    ? <ClipboardCheck aria-hidden="true" />
    : entry.type === 'RECOGNITION'
      ? <Star aria-hidden="true" />
      : entry.type === 'INCIDENT'
        ? <TriangleAlert aria-hidden="true" />
        : <img src={roleChangeIcon} alt="" />
        const title: string = entry.type === 'EVALUATION'
  ? entry.evaluation?.kind === 'PROBATION' ? 'Evaluación de periodo de prueba' : 'Evaluación adicional'
  : entry.type === 'ROLE_CHANGE'
    ? entry.roleChange?.initial ? 'Rol inicial' : 'Cambio de rol'
    : (entry.title ?? '')

  return (
    <article className={`collaborator-timeline-page__entry is-${entry.type.toLowerCase().replace('_', '-')}`}>
      <div className="collaborator-timeline-page__marker" aria-hidden="true">{icon}</div>
      <button
        className="collaborator-timeline-page__entry-card"
        type="button"
        aria-pressed={selected}
        aria-label={`Ver detalle: ${title}`}
        onClick={onSelect}
      >
        <div className="collaborator-timeline-page__entry-meta">
          <span className="collaborator-timeline-page__entry-type">{typeLabel(entry.type)}</span>
          <time dateTime={entry.date}>{formatShortDate(entry.date)}</time>
        </div>
        <h3>{title}</h3>
        <EntryDetails entry={entry} />
        {entry.description && <p className="collaborator-timeline-page__description">{entry.description}</p>}
        <div className="collaborator-timeline-page__logged">
          {entry.type === 'ROLE_CHANGE' ? <LockKeyhole aria-hidden="true" /> : <PencilLine aria-hidden="true" />}
          <span>{entry.type === 'ROLE_CHANGE'
            ? `Automático al guardar el registro · cambio de ${entry.loggedBy === 'system' ? 'sistema' : entry.loggedBy}, ${formatShortDate(bogotaDate(entry.loggedAt))} · no se puede editar`
            : `Registrado por ${entry.loggedBy} · ${formatShortDate(bogotaDate(entry.loggedAt))}`}</span>
        </div>
      </button>
    </article>
  )
}

function EntryDetails({ entry }: Readonly<{ entry: TimelineEntry }>) {
  if (entry.type === 'EVALUATION' && entry.evaluation) {
    return (
      <div className="collaborator-timeline-page__entry-details">
        <span>Talent Review <strong>{entry.evaluation.talentReview.name}</strong></span>
        <span>Calificación <strong>{entry.evaluation.rating} de 5</strong></span>
        {entry.evaluation.feedbackSource && <span>Retroalimentación de <strong>{entry.evaluation.feedbackSource}</strong></span>}
      </div>
    )
  }
  if (entry.type === 'INCIDENT' && entry.incident) {
    return (
      <div className="collaborator-timeline-page__entry-details">
        {entry.incident.type && <span>Tipo <strong>{incidentTypeLabel(entry.incident.type)}</strong></span>}
        <span>Severidad <strong>{incidentSeverityLabel(entry.incident.severity)}</strong></span>
      </div>
    )
  }
  if (entry.type === 'ROLE_CHANGE' && entry.roleChange) {
    const change = entry.roleChange
    if (change.initial) {
      const context = [change.client, change.project, 'rol inicial al contratar'].filter(Boolean).join(' · ')
      return (
        <>
          <div className="collaborator-timeline-page__role-initial-details">
            <div><span>Rol</span><strong>{change.newRole ?? '—'}</strong></div>
            <div><span>Nivel</span><strong>Nivel {change.newLevel ?? '—'}</strong></div>
          </div>
          <p className="collaborator-timeline-page__role-details">{context}</p>
        </>
      )
    }

    const details = [
      change.previousRole !== change.newRole
        ? `Rol ${change.previousRole ?? '—'} → ${change.newRole ?? '—'}`
        : change.newRole,
      `Nivel ${change.previousLevel ?? '—'} → Nivel ${change.newLevel ?? '—'}`,
      change.client,
      change.project,
    ].filter(Boolean)
    return <p className="collaborator-timeline-page__role-details">{details.join(' · ')}</p>
  }
  return null
}

function SummaryPanel({
  summary,
  loading,
  error,
  onRetry,
}: Readonly<{
  summary?: TimelineSummary
  loading: boolean
  error?: unknown
  onRetry: () => void
}>) {
  return (
    <aside className="collaborator-timeline-page__summary" aria-label="Resumen del historial">
      <h2>Resumen</h2>
      {loading && <p className="collaborator-timeline-page__summary-state" role="status">Cargando resumen…</p>}
      {error !&& (
        <div className="collaborator-timeline-page__summary-error" role="alert">
          <p>{errorMessage(error, 'No se pudo cargar el resumen.')}</p>
          <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
        </div>
      )}
      {!loading && !error && summary && (
        <>
          <dl className="collaborator-timeline-page__summary-list">
            <SummaryItem
              label="Evaluación de periodo de prueba"
              value={summary.probationEvaluation.done
                ? `Hecha · ${summary.probationEvaluation.talentReview.name}`
                : 'Pendiente · obligatoria'}
              valueTone={summary.probationEvaluation.done ? undefined : 'warning'}
              detail={summary.probationEvaluation.done
                ? `${formatShortDate(summary.probationEvaluation.date)} · obligatoria, a los 3 meses`
                : summary.probationEvaluation.dueDate
                  ? `Fecha límite ${formatShortDate(summary.probationEvaluation.dueDate)} · a los 3 meses`
                  : undefined}
            />
            <SummaryItem
              label="Última evaluación"
              value={summary.lastEvaluation
                ? `${summary.lastEvaluation.talentReview.name} · ${summary.lastEvaluation.rating} de 5`
                : 'Sin evaluaciones'}
              detail={summary.lastEvaluation
                ? `${formatShortDate(summary.lastEvaluation.date)} · ${evaluationKindLabel(summary.lastEvaluation.kind)}`
                : 'Después de la probatoria, las evaluaciones son opcionales'}
            />
            {summary.evaluations.total > 0 && (
              <SummaryItem
                label="Evaluaciones"
                value={String(summary.evaluations.total)}
                detail={`${summary.evaluations.probation} de periodo de prueba · ${summary.evaluations.additional} adicionales`}
              />
            )}
            {summary.recognitions.total > 0 && (
              <SummaryItem
                label="Reconocimientos"
                value={String(summary.recognitions.total)}
                detail={summary.recognitions.lastDate ? `Último: ${formatShortDate(summary.recognitions.lastDate)}` : undefined}
              />
            )}
            {summary.incidents.total > 0 && (
              <SummaryItem
                label="Incidentes"
                value={String(summary.incidents.total)}
                detail={[
                  summary.incidents.lastDate ? `Último: ${formatShortDate(summary.incidents.lastDate)}` : undefined,
                  summary.incidents.lastSeverity ? `severidad ${incidentSeverityLabel(summary.incidents.lastSeverity).toLowerCase()}` : undefined,
                ].filter(Boolean).join(' · ') || undefined}
              />
            )}
            <SummaryItem
  label="Rol actual"
  value={`${summary.currentRole.role ?? '—'} · Nivel ${summary.currentRole.level ?? '—'}`}
  detail={summary.currentRole.since
    ? `Desde ${formatShortDate(summary.currentRole.since)}${summary.currentRole.previousRole === null && summary.currentRole.previousLevel === null ? ' · rol inicial' : ''}${summary.currentRole.previousLevel !== null ? ` · antes Nivel ${summary.currentRole.previousLevel}` : ''}${summary.currentRole.previousRole && summary.currentRole.previousRole !== summary.currentRole.role ? ` · antes ${summary.currentRole.previousRole}` : ''}`
    : undefined}
/>
          </dl>
          <div className="collaborator-timeline-page__ai-risk">
            <strong>Riesgo de rotación (IA)</strong>
            <p>Próximamente. Se calculará con este historial.</p>
          </div>
        </>
      )}
    </aside>
  )
}

function SummaryItem({
  label,
  value,
  detail,
  valueTone,
}: Readonly<{ label: string; value: string; detail?: string; valueTone?: 'warning' }>) {
  return (
    <div className="collaborator-timeline-page__summary-item">
      <dt>{label}</dt>
      <dd className={valueTone ? `is-${valueTone}` : undefined}>{value}</dd>
      {detail && <dd className="collaborator-timeline-page__summary-detail">{detail}</dd>}
    </div>
  )
}

function typeLabel(type: TimelineEntryType): string {
  if (type === 'EVALUATION') return 'Evaluación'
  if (type === 'RECOGNITION') return 'Reconocimiento'
  if (type === 'INCIDENT') return 'Incidente'
  return 'Cambio de rol'
}

function evaluationKindLabel(kind: 'PROBATION' | 'ADDITIONAL'): string {
  return kind === 'PROBATION' ? 'periodo de prueba' : 'adicional'
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase('es'))
    .join('')
}

/** Día calendario (aaaa-mm-dd) de un instante en hora de Colombia: `loggedAt` viene en UTC. */
function bogotaDate(instant: string): string {
  const date = new Date(instant)
  if (Number.isNaN(date.getTime())) return instant
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'America/Bogota',
  }).format(date)
}

function formatShortDate(value: string): string {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return value
  const parts = new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).formatToParts(new Date(Date.UTC(year, month - 1, day)))
  const dayPart = parts.find((part) => part.type === 'day')?.value
  const monthPart = parts.find((part) => part.type === 'month')?.value
  const yearPart = parts.find((part) => part.type === 'year')?.value
  return dayPart && monthPart && yearPart ? `${dayPart} ${monthPart} ${yearPart}` : value
}

function groupByYear(entries: TimelineEntry[]): Array<{ year: string; items: TimelineEntry[] }> {
  const groups = new Map<string, TimelineEntry[]>()
  for (const entry of entries) {
    const year = entry.date.slice(0, 4)
    const items = groups.get(year) ?? []
    items.push(entry)
    groups.set(year, items)
  }
  return Array.from(groups, ([year, items]) => ({ year, items }))
}

function hasActiveFilters(
  type: TimelineEntryType | undefined,
  from: string | null | undefined,
  to: string | null | undefined,
): boolean {
  return Boolean(type || from || to)
}

function pageRange(page: number, size: number, total: number): string {
  const first = (page - 1) * size + 1
  const last = Math.min(page * size, total)
  return `${first}–${last} de ${total}`
}

function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo e inténtalo otra vez.'
    if (error.status === 403) return 'No tienes permiso para consultar este historial.'
    if (error.status === 404) return 'No se encontró el recurso solicitado.'
    if (error.status === 400) {
      return error.errors?.find((item) => item.field === 'to')?.message ?? error.detail
    }
    return error.detail || fallback
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}

