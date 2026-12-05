import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useResourceDetail } from '../../hooks/useResourceDetail'
import type { Recurso } from '../../types'
import type { ResourceLastChange, ResourceResponse } from '../../services/resources.types'
import { ExtendEndDateModal } from './ExtendEndDateModal'
import { RemoveFromProjectModal } from './RemoveFromProjectModal'
import { AlertIcon, ClockIcon, EditIcon, XIcon } from '../icons'
import { Button } from '../ui/Button'
import { Chip } from '../ui/Chip'
import { canPerformResourceAction } from './resourceDetailPermissions'
import { calculateAssignmentRail } from './resourceAssignmentRail'
import extendEndDateCalendarIcon from '../../assets/extend-end-date-calendar.svg'
import removeFromProjectIcon from '../../assets/remove-from-project.svg'
import {
  formatDaysToEnd,
  formatResourceDate,
  formatResourceDateTime,
  formatVacationMonth,
} from './resourceDetailView'
import './ResourceDetailDrawer.css'

interface ResourceDetailDrawerProps {
  resource: Recurso
  onClose: () => void
  onEdit: (resource: Recurso) => void
  onEndDateExtended?: (resource: ResourceResponse) => void
  onExtensionNotPending?: (message: string) => void
  onResourceRemoved?: (resource: ResourceResponse) => void
}

export function ResourceDetailDrawer({
  resource,
  onClose,
  onEdit,
  onEndDateExtended,
  onExtensionNotPending,
  onResourceRemoved,
}: Readonly<ResourceDetailDrawerProps>) {
  const { roles } = useAuth()
  const navigate = useNavigate()
  const {
    resource: detail,
    replaceResource,
    lastChange,
    loading,
    error,
    lastChangeError,
    refetch,
  } = useResourceDetail(resource.id)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [extendEndDateOpen, setExtendEndDateOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)

  useEffect(() => {
    closeRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !extendEndDateOpen && !removeOpen) onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [onClose, extendEndDateOpen, removeOpen])

  return (
    <div className="resource-detail-drawer__layer">
      <button className="resource-detail-drawer__backdrop" type="button" tabIndex={-1} aria-hidden="true" aria-label="Cerrar" onClick={onClose} />
      <dialog
        open
        className="resource-detail-drawer"
        aria-modal="true"
        aria-labelledby="resource-detail-drawer-title"
      >
        <header className="resource-detail-drawer__header">
          <div className="resource-detail-drawer__identity">
            <div className="resource-detail-drawer__identity-main">
              <div className="resource-detail-drawer__avatar" aria-hidden="true">
                {getInitials(detail?.name ?? resource.nombre)}
              </div>
              <div>
                <h2 id="resource-detail-drawer-title">{detail?.name ?? resource.nombre}</h2>
                <p className="resource-detail-drawer__employee">
                  #{detail?.employeeNumber ?? resource.nEmpleado.replace(/^#/, '')}
                  {' · Nivel '}
                  {detail?.level ?? resource.nivel.replace(/^N/, '')}
                  {' · '}
                  {detail?.workMode?.name ?? 'Modalidad no especificada'}
                </p>
              </div>
            </div>
            <button
              ref={closeRef}
              className="resource-detail-drawer__close"
              type="button"
              aria-label="Cerrar detalle del recurso"
              onClick={onClose}
            >
              <XIcon />
            </button>
          </div>
          <div className="resource-detail-drawer__chips">
            <Chip tone="ok" className="resource-detail-drawer__status-chip">
              {detail?.status.label ?? getResourceStatusLabel(resource.estado)}
            </Chip>
            <Chip tone={detail?.situation.code === 'PENDIENTE_CONFIRMACION' ? 'danger' : 'neutral'}>
              {detail?.situation.label ?? 'Situación no disponible'}
            </Chip>
          </div>
        </header>

        {/* Enfocable para desplazarse con el teclado cuando el contenido no cabe (WCAG 2.1.1) */}
        <div className="resource-detail-drawer__body" tabIndex={0} role="region" aria-label="Datos del recurso">
          {loading && (
            <div className="resource-detail-drawer__state" aria-label="Cargando detalle">
              Cargando detalle…
            </div>
          )}
          {Boolean(error) && (
            <div className="resource-detail-drawer__state resource-detail-drawer__state--error" role="alert">
              <p>No se pudo cargar el detalle del recurso.</p>
              <Button variant="secondary" onClick={refetch}>Reintentar</Button>
            </div>
          )}
          {!loading && !error && detail && (
            <ResourceDetailContent
              detail={detail}
              canExtendEndDate={canPerformResourceAction(roles, 'extend-end-date')}
              canRemoveFromProject={canPerformResourceAction(roles, 'remove-from-project')}
              onExtendEndDate={() => setExtendEndDateOpen(true)}
              onRemoveFromProject={() => setRemoveOpen(true)}
            />
          )}
          {!loading && !error && detail && (
            <LastChangeSection lastChange={lastChange} error={lastChangeError} onRetry={refetch} />
          )}
        </div>

        <footer className="resource-detail-drawer__footer">
          {canPerformResourceAction(roles, 'edit') && (
            <Button icon={<EditIcon />} onClick={() => onEdit(resource)}>Editar registro</Button>
          )}
          {canPerformResourceAction(roles, 'history') && (
            <Button
              variant="secondary"
              icon={<ClockIcon />}
              onClick={() => navigate(`/recursos/${resource.id}/historial`, { state: { resource } })}
            >
              Historial
            </Button>
          )}
          {canPerformResourceAction(roles, 'audit') && (
            <Button variant="secondary" icon={<ClockIcon />} onClick={() => navigate(`/auditoria/${resource.id}`)}>Auditoría</Button>
          )}
        </footer>
      </dialog>
      {extendEndDateOpen && detail && (
        <ExtendEndDateModal
          resource={detail}
          onClose={() => setExtendEndDateOpen(false)}
          onSaved={(saved) => {
            replaceResource(saved)
            setExtendEndDateOpen(false)
            onEndDateExtended?.(saved)
          }}
          onNotPending={(message) => onExtensionNotPending?.(message)}
          onRefresh={refetch}
        />
      )}
      {removeOpen && detail && (
        <RemoveFromProjectModal
          resource={detail}
          onClose={() => setRemoveOpen(false)}
          onSaved={(saved) => {
            replaceResource(saved)
            setRemoveOpen(false)
            onResourceRemoved?.(saved)
          }}
          onRefresh={refetch}
        />
      )}
    </div>
  )
}

function ResourceDetailContent({
  detail,
  canExtendEndDate,
  canRemoveFromProject,
  onExtendEndDate,
  onRemoveFromProject,
}: Readonly<{
  detail: ResourceResponse
  canExtendEndDate: boolean
  canRemoveFromProject: boolean
  onExtendEndDate: () => void
  onRemoveFromProject: () => void
}>) {
  const assignment = detail.assignment
  return (
    <div className="resource-detail-drawer__content">
      <section className="resource-detail-drawer__section" aria-labelledby="resource-project-title">
        <h3 id="resource-project-title">Proyecto</h3>
        {assignment ? (
          <div className={`resource-detail-drawer__project-card${detail.situation.code === 'PENDIENTE_CONFIRMACION' ? ' is-pending' : ''}`}>
            <div className="resource-detail-drawer__project-heading">
              <div>
                <strong>{assignment.client.name}</strong>
                <span>{assignment.project.name}</span>
              </div>
              <span className={`resource-detail-drawer__days-badge${isAssignmentOverdue(assignment) ? ' is-overdue' : ''}`}>
                {formatDaysToEnd(assignment.daysToEndDate)}
              </span>
            </div>
            <AssignmentRail detail={detail} />
            <dl className="resource-detail-drawer__grid">
              <DetailItem
                label="Líder NPD"
                value={leaderLabel(assignment.leader?.name, assignment.leaderEmployeeNumber)}
              />
              <DetailItem label="Rol actual en cliente" value={assignment.clientRole?.name ?? 'No especificado'} />
              <DetailItem label="Contacto por cliente" value={assignment.clientContactEmail ?? 'No especificado'} />
              <DetailItem label="Equipo / laptop" value={assignment.equipment?.name ?? 'No especificado'} />
              <DetailItem
                label="Fin de contrato"
                value={(
                  <>
                    {formatResourceDate(assignment.project.contractEndDate)}
                    <span className="resource-detail-drawer__value-suffix"> · del proyecto</span>
                  </>
                )}
              />
            </dl>
            {detail.situation.code === 'PENDIENTE_CONFIRMACION' && (
              <>
                <PendingConfirmationNotice />
                {(canRemoveFromProject || canExtendEndDate) && (
                  <div className="resource-detail-drawer__pending-actions">
                    {canRemoveFromProject && (
                      <Button
                        className="resource-detail-drawer__action-button"
                        icon={<img src={removeFromProjectIcon} alt="" />}
                        onClick={onRemoveFromProject}
                      >
                        Quitar del proyecto
                      </Button>
                    )}
                    {canExtendEndDate && (
                      <Button
                        variant="secondary"
                        className="resource-detail-drawer__action-button"
                        icon={<img src={extendEndDateCalendarIcon} alt="" />}
                        onClick={onExtendEndDate}
                      >
                        Extender fecha final
                      </Button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        ) : <p className="resource-detail-drawer__empty">Sin proyecto</p>}
      </section>

      <section className="resource-detail-drawer__section" aria-labelledby="resource-contract-title">
        <h3 id="resource-contract-title">Contrato</h3>
        <dl className="resource-detail-drawer__grid">
          <DetailItem label="Fecha de inicio de contrato" value={formatResourceDate(detail.hireDate)} />
          <DetailItem label="En periodo de prueba" value={isOnProbation(detail.probationEndDate) ? 'Sí' : 'No'} />
          <DetailItem
            label="Día 90 de probatoria"
            value={detail.probationEndDate ? (
              <>
                {formatResourceDate(detail.probationEndDate)}
                <span className="resource-detail-drawer__value-suffix"> · calculado</span>
              </>
            ) : '—'}
          />
          <DetailItem label="Mes de vacaciones" value={formatVacationMonth(detail.vacationMonth)} />
        </dl>
      </section>

      <section className="resource-detail-drawer__section" aria-labelledby="resource-collaborator-title">
        <h3 id="resource-collaborator-title">Colaborador</h3>
        <dl className="resource-detail-drawer__grid">
          <DetailItem label="Puesto" value={detail.jobTitle?.name ?? '—'} />
          <DetailItem label="Posición" value={detail.position?.name ?? '—'} />
          <DetailItem label="UEN" value={detail.businessUnit?.name ?? '—'} />
          <DetailItem label="Modalidad laboral" value={detail.workMode?.name ?? '—'} />
          <DetailItem label="Correo" value={detail.email ?? '—'} />
          <DetailItem label="Talent Review" value={detail.talentReview?.name ?? '—'} />
          <DetailItem label="Desvinculación" value={formatTermination(detail.termination)} />
        </dl>
      </section>
    </div>
  )
}

function DetailItem({ label, value }: Readonly<{ label: string; value: ReactNode }>) {
  return (
    <div className="resource-detail-drawer__item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}

function AssignmentRail({ detail }: Readonly<{ detail: ResourceResponse }>) {
  if (!detail.assignment) return null

  const assignment = detail.assignment
  const startDate = assignment.startDate ?? detail.hireDate
  const rail = calculateAssignmentRail({
    startDate,
    endDate: assignment.endDate,
    indefinite: assignment.indefinite,
    today: getTodayIso(),
  })
  const railTone = getAssignmentRailTone(assignment, detail.status.code)
  const endLabel = assignment.indefinite
    ? 'sin fecha final'
    : `fecha final ${formatResourceDate(assignment.endDate)}`

  return (
    <div className="resource-detail-drawer__rail">
      <div
        className="resource-detail-drawer__rail-graphic"
        role="img"
        aria-label={`Asignación desde ${formatResourceDate(startDate)} hasta ${endLabel}`}
      >
        <svg className="resource-detail-drawer__rail-track" viewBox="0 0 100 26" preserveAspectRatio="none" aria-hidden="true">
          <rect className={`resource-detail-drawer__rail-bar is-${railTone}`} x={rail.startPercent} width={rail.widthPercent} />
          {rail.todayPercent !== null && (
            <line className="resource-detail-drawer__rail-today" x1={rail.todayPercent} x2={rail.todayPercent} y1="0" y2="26" />
          )}
        </svg>
      </div>
      <p className="resource-detail-drawer__rail-caption">
        En el proyecto desde {formatResourceDate(startDate)} → {endLabel}
      </p>
    </div>
  )
}

function leaderLabel(name: string | undefined, employeeNumber: string | number | null | undefined): string {
  if (!name) return 'No especificado'
  return employeeNumber ? [name, `cód. ${employeeNumber}`].join(' · ') : name
}

function LastChangeSection({
  lastChange,
  error,
  onRetry,
}: Readonly<{
  lastChange: ResourceLastChange | null | undefined
  error: unknown
  onRetry: () => void
}>) {
  return (
    <section className="resource-detail-drawer__section" aria-labelledby="resource-last-change-title">
      <h3 id="resource-last-change-title">Último cambio</h3>
      <LastChangeContent lastChange={lastChange} error={error} onRetry={onRetry} />
    </section>
  )
}

function LastChangeContent({
  lastChange,
  error,
  onRetry,
}: Readonly<{
  lastChange: ResourceLastChange | null | undefined
  error: unknown
  onRetry: () => void
}>) {
  if (error) {
    return (
      <div className="resource-detail-drawer__state resource-detail-drawer__state--error" role="alert">
        <p>No se pudo cargar el último cambio.</p>
        <Button variant="secondary" onClick={onRetry}>Reintentar</Button>
      </div>
    )
  }
  if (lastChange === null) return <p className="resource-detail-drawer__empty">Sin cambios registrados</p>
  if (lastChange === undefined) return <p className="resource-detail-drawer__empty">Cargando cambios…</p>
  return (
        <div className="resource-detail-drawer__last-change">
          {lastChange.action === 'CREATE'
            ? <p>Registro creado por {lastChange.actor}</p>
            : lastChange.fields.map((field) => (
              <p key={field.field}>
                {lastChange.actor} cambió <strong>{field.label}</strong> de{' '}
                {formatLastChangeValue(field.field, field.oldValue)} a {formatLastChangeValue(field.field, field.newValue)}
                {' · '}
                {formatResourceDateTime(lastChange.occurredAt)}.
              </p>
            ))}
        </div>
  )
}

function formatLastChangeValue(field: string, value: string | null): string {
  if (value === null || value.trim() === '') return '—'
  // «Indefinido» (or any other non-date text) must not reach the date formatter: it throws RangeError
  const isDate = field.toLowerCase().includes('date') && /^\d{4}-\d{2}-\d{2}/.test(value)
  return isDate && !Number.isNaN(Date.parse(value.slice(0, 10))) ? formatResourceDate(value) : value
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function getResourceStatusLabel(status: unknown): string {
  if (typeof status === 'string') return status
  if (typeof status !== 'object' || status === null || !('label' in status)) return 'Estado no disponible'
  return typeof status.label === 'string' ? status.label : 'Estado no disponible'
}

function isOnProbation(probationEndDate: string | null): boolean {
  if (!probationEndDate) return false
  const today = new Date()
  const endDate = new Date(`${probationEndDate}T23:59:59`)
  return endDate >= today
}

function formatTermination(
  termination: ResourceResponse['termination'],
): string {
  if (!termination) return '—'
  const date = termination.date ? formatResourceDate(termination.date) : null
  const reason = termination.reason?.name
  if (date && reason) return `${date} · ${reason}`
  return date ?? reason ?? '—'
}

function isAssignmentOverdue(assignment: NonNullable<ResourceResponse['assignment']>): boolean {
  return (assignment.daysToEndDate ?? 0) < 0
}

function getAssignmentRailTone(
  assignment: NonNullable<ResourceResponse['assignment']>,
  status: ResourceResponse['status']['code'],
): 'danger' | 'warn' | 'ok' {
  if (isAssignmentOverdue(assignment) || status === 'BAJA') return 'danger'
  return status === 'LICENCIA' ? 'warn' : 'ok'
}

function PendingConfirmationNotice() {
  return (
    <div className="resource-detail-drawer__pending-notice" role="note">
      <span className="resource-detail-drawer__pending-icon"><AlertIcon /></span>
      <p>
        <strong>Pendiente de confirmación.</strong>
        {' '}La fecha final pasó y nadie la extendió. Confirma si sigue en el proyecto o quítalo.
      </p>
    </div>
  )
}

function getTodayIso(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
