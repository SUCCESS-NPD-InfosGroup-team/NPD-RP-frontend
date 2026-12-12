import { Link } from 'react-router-dom'
import { ARRIVALS_PATH } from '../arribos/ArrivalsStrip'
import { ARRIVAL_TYPE_META, countLabel, formatRemaining, isUrgent } from '../arribos/arrivalsView'
import { ArrowRightIcon } from '../icons'
import { Chip } from '../ui/Chip'
import type { ArrivalEvent } from '../../services/arrivals.types'
import { formatShortDate } from '../../utils/dates'
import './UpcomingEndsPanel.css'

/** Window of the panel: today to today + 30 days, both included (same as `upcomingEnds` and `dueIn30Days`) */
const UPCOMING_ENDS_WINDOW_DAYS = 30

interface UpcomingEndsPanelProps {
  /** `upcomingEnds` of the Tablero summary (SCRUM-260), already sorted by date */
  ends: ArrivalEvent[]
}

/**
 * «Vencimientos próximos» (HE-07-HU-03, SCRUM-261): contract, assignment and probation ends of the next
 * 30 days, nearest first, with their type (CA-02), a scrollable list (CA-06) and the link to Arribos
 * (CA-07). The rows come with the rest of the summary, so the panel and the «Vencen en 30 días» card
 * always agree.
 */
export function UpcomingEndsPanel({ ends }: Readonly<UpcomingEndsPanelProps>) {
  return (
    <section className="upcoming-ends" aria-labelledby="upcoming-ends-title">
      <header className="upcoming-ends__header">
        <div>
          <h2 id="upcoming-ends-title" className="upcoming-ends__title">
            Vencimientos próximos
            <span className="upcoming-ends__total" aria-label={countLabel(ends.length, 'vencimiento', 'vencimientos')}>
              {ends.length}
            </span>
          </h2>
          <p className="upcoming-ends__subtitle">
            Contratos, asignaciones y probatorias de los próximos {UPCOMING_ENDS_WINDOW_DAYS} días
          </p>
        </div>
        <Link className="upcoming-ends__all" to={ARRIVALS_PATH}>
          Ver todos en Arribos
          <ArrowRightIcon />
        </Link>
      </header>
      {ends.length === 0 ? (
        <p className="upcoming-ends__empty">Nada vence en los próximos {UPCOMING_ENDS_WINDOW_DAYS} días.</p>
      ) : (
        <ul className="upcoming-ends__list" aria-label="Vencimientos ordenados por fecha">
          {ends.map((end) => <UpcomingEndRow key={`${end.type}-${end.id}`} end={end} />)}
        </ul>
      )}
    </section>
  )
}

function UpcomingEndRow({ end }: Readonly<{ end: ArrivalEvent }>) {
  const meta = ARRIVAL_TYPE_META[end.type]
  // A contract end affects the whole team: it has no person, so the project and its team size name it
  const who = end.resource?.name ?? end.project ?? 'Proyecto sin nombre'
  const team = end.resource ? null : countLabel(end.resourceCount, 'colaborador', 'colaboradores')
  const where = [end.client, end.resource ? end.project : null].filter(Boolean).join(' · ')
  const days = end.daysRemaining === 0 ? 'vence hoy' : `faltan ${countLabel(end.daysRemaining, 'día', 'días')}`

  return (
    <li className="upcoming-ends__item">
      <span
        className={`upcoming-ends__days${isUrgent(end.daysRemaining) ? ' upcoming-ends__days--urgent' : ''}`}
        aria-label={days}
      >
        {formatRemaining(end.daysRemaining)}
      </span>
      <span className="upcoming-ends__body">
        <Chip tone={meta.tone}>{meta.label}</Chip>
        <strong className="upcoming-ends__who">{who}</strong>
        <small className="upcoming-ends__where">{[team, where].filter(Boolean).join(' · ') || 'Sin cliente'}</small>
      </span>
      <time className="upcoming-ends__date" dateTime={end.date}>{formatShortDate(end.date, true)}</time>
    </li>
  )
}
