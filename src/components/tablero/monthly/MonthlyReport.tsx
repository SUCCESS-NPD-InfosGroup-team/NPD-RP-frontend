import { useCallback, useState } from 'react'
import { AlertTriangle, Clock } from 'lucide-react'
import {
  getMonthlyReportsApi,
  type MonthlyReportDetail,
  type MonthlyReportSummary,
} from '../../../services/monthlyReports'
import { MonthlyMovementsTable } from './MonthlyMovementsTable'
import { MonthlyReportChart } from './MonthlyReportChart'
import {
  formatDateTime,
  monthName,
  periodLabel,
  previousPeriod,
  signed,
} from './monthlyReport.format'
import { useApiResource } from './useApiResource'
import './monthlyReport.css'

/** Meses del selector que se piden: más de los que habrá en años (el primero es 2026-12). */
const MONTHS_PAGE_SIZE = 100
const MOVEMENTS_PAGE_SIZE = 25

/** El mes que se abre: el generado más reciente; si no hay, el más reciente. */
function defaultPeriod(months: MonthlyReportSummary[]): string | null {
  return (months.find((item) => item.status === 'GENERATED') ?? months[0])?.period ?? null
}

function StatusChip({ report }: Readonly<{ report: MonthlyReportSummary }>) {
  if (report.status === 'GENERATED' && report.generatedAt) {
    return <span className="monthly-report__status monthly-report__status--ok">Generado el {formatDateTime(report.generatedAt)}</span>
  }
  if (report.status === 'FAILED') {
    return <span className="monthly-report__status monthly-report__status--danger">Falló la generación</span>
  }
  return <span className="monthly-report__status">Aún no generado</span>
}

/** Sin cifras ni gráfico vacío: cuándo se generará o se reintentará (CA-02). */
function PendingState({ report }: Readonly<{ report: MonthlyReportSummary }>) {
  const failed = report.status === 'FAILED'
  const month = monthName(report.period)
  const next = report.nextAttemptAt ? formatDateTime(report.nextAttemptAt) : null
  return (
    <div className={`monthly-report__empty${failed ? ' monthly-report__empty--danger' : ''}`} role={failed ? 'alert' : 'status'}>
      <span className="monthly-report__empty-icon" aria-hidden="true">
        {failed ? <AlertTriangle size={18} /> : <Clock size={18} />}
      </span>
      <h2>{failed ? `No se pudo generar el reporte de ${month}` : `El reporte de ${month} aún no está disponible`}</h2>
      <p>
        {failed
          ? `Se reintenta automáticamente cada hora.${next ? ` Próximo intento: ${next}.` : ''}`
          : next
            ? `Se genera solo el ${next.replace(', ', ' a las ')}, con las altas y bajas del mes completo.`
            : 'Se genera solo al cierre del mes, con las altas y bajas del mes completo.'}
      </p>
    </div>
  )
}

function Figures({ report }: Readonly<{ report: MonthlyReportDetail }>) {
  const month = monthName(report.period)
  const cards = [
    { label: 'Total de colaboradores', value: String(report.total ?? 0), detail: `al cierre de ${month}` },
    {
      label: 'Altas',
      value: String(report.hires ?? 0),
      detail: report.firstReport
        ? 'primer reporte: sin mes anterior para comparar'
        : `no estaban en el reporte de ${monthName(previousPeriod(report.period))}`,
      tone: 'hires',
    },
    { label: 'Bajas', value: String(report.departures ?? 0), detail: 'quedaron Sin proyecto en el mes', tone: 'departures' },
    { label: 'Variación neta', value: signed(report.netChange ?? 0), detail: 'altas − bajas' },
  ]
  return (
    <dl className="monthly-report__figures">
      {cards.map((card) => (
        <div key={card.label} className="monthly-report__figure">
          <dt>{card.label}</dt>
          <dd className={`monthly-report__value${card.tone ? ` monthly-report__value--${card.tone}` : ''}`}>{card.value}</dd>
          <dd className="monthly-report__detail">{card.detail}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Pestaña «Reporte mensual» del Tablero (SCRUM-104, HU-02). */
export function MonthlyReport() {
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null)
  const [movementsPage, setMovementsPage] = useState(0)

  const loadMonths = useCallback(
    async (signal: AbortSignal) => (await getMonthlyReportsApi()).listReports(0, MONTHS_PAGE_SIZE, signal),
    [],
  )
  const months = useApiResource('months', loadMonths, 'No se pudieron cargar los meses del reporte mensual.')
  const monthList = months.state.status === 'success' ? months.state.data.items : []
  const period = chosenPeriod ?? defaultPeriod(monthList)

  const loadDetail = useCallback(
    async (signal: AbortSignal) => (await getMonthlyReportsApi()).getReportDetail(period ?? '', signal),
    [period],
  )
  const detail = useApiResource(period, loadDetail, 'No se pudo cargar el reporte del mes.')
  const report = detail.state.status === 'success' ? detail.state.data : null
  const generated = report?.status === 'GENERATED'

  const loadMovements = useCallback(
    async (signal: AbortSignal) =>
      (await getMonthlyReportsApi()).listMovements(period ?? '', movementsPage, MOVEMENTS_PAGE_SIZE, signal),
    [period, movementsPage],
  )
  const movements = useApiResource(
    generated ? `${period}/${movementsPage}` : null,
    loadMovements,
    'No se pudieron cargar los movimientos del mes.',
  )

  function choose(next: string) {
    setChosenPeriod(next)
    setMovementsPage(0)
  }

  return (
    <section className="monthly-report" aria-labelledby="monthly-report-heading">
      <h2 id="monthly-report-heading" className="visually-hidden">Reporte mensual de ingresos y salidas</h2>

      {months.state.status === 'loading' && <p className="monthly-report__message">Cargando reporte mensual…</p>}
      {months.state.status === 'error' && (
        <div role="alert" className="monthly-report__message monthly-report__message--error">
          <p>{months.state.message}</p>
          <button type="button" className="monthly-report__button" onClick={months.retry}>Reintentar</button>
        </div>
      )}
      {months.state.status === 'success' && period === null && (
        <p className="monthly-report__message">Aún no hay meses en el reporte mensual.</p>
      )}

      {period !== null && (
        <>
          <header className="monthly-report__toolbar">
            <label className="monthly-report__month">
              <span>Mes</span>
              <select value={period} onChange={(event) => choose(event.target.value)}>
                {monthList.map((item) => (
                  <option key={item.period} value={item.period}>{periodLabel(item.period)}</option>
                ))}
              </select>
            </label>
            {report && <StatusChip report={report} />}
          </header>

          {detail.state.status === 'loading' && <p className="monthly-report__message">Cargando el reporte de {monthName(period)}…</p>}
          {detail.state.status === 'error' && (
            <div role="alert" className="monthly-report__message monthly-report__message--error">
              <p>{detail.state.message}</p>
              <button type="button" className="monthly-report__button" onClick={detail.retry}>Reintentar</button>
            </div>
          )}
          {report && !generated && <PendingState report={report} />}
          {report && generated && (
            <>
              <Figures report={report} />
              <p className="monthly-report__note">
                <strong>Cómo se cuenta.</strong> Alta: colaborador que está en este reporte y no estaba en el del mes
                anterior. Baja: colaborador que quedó Sin proyecto durante el mes (lo quitaron del proyecto, se
                desactivó su proyecto o pasó a Estado Baja). Cada reporte guarda su propia lista de colaboradores.
              </p>
              <MonthlyReportChart series={report.series} selectedPeriod={report.period} />
              <MonthlyMovementsTable
                period={report.period}
                movements={movements.state.status === 'success' ? movements.state.data : null}
                loading={movements.state.status === 'loading'}
                error={movements.state.status === 'error' ? movements.state.message : null}
                onPage={setMovementsPage}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}
