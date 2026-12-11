import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { MonthlyMovementsResponse } from '../../../services/monthlyReports'
import { formatDate, monthName } from './monthlyReport.format'

interface MonthlyMovementsTableProps {
  period: string
  movements: MonthlyMovementsResponse | null
  loading: boolean
  error: string | null
  onPage: (page: number) => void
}

/** «Movimientos del mes»: altas y bajas, 25 por página (CA-05). */
export function MonthlyMovementsTable({ period, movements, loading, error, onPage }: Readonly<MonthlyMovementsTableProps>) {
  const page = movements?.page
  const total = page?.totalElements ?? 0
  const first = page && total > 0 ? page.number * page.size + 1 : 0
  const last = page ? Math.min((page.number + 1) * page.size, total) : 0

  return (
    <section className="monthly-movements" aria-labelledby="monthly-movements-title">
      <header className="monthly-movements__header">
        <h2 id="monthly-movements-title" className="monthly-movements__title">Movimientos de {monthName(period)}</h2>
        <span className="monthly-movements__count">{total === 1 ? '1 registro' : `${total} registros`}</span>
        {page && page.totalPages > 1 && (
          <nav className="monthly-movements__pager" aria-label="Páginas de movimientos">
            <span>
              <strong>{first}–{last}</strong> de <strong>{total}</strong>
            </span>
            <button type="button" aria-label="Página anterior" disabled={page.number <= 0} onClick={() => onPage(page.number - 1)}>
              <ChevronLeft size={16} aria-hidden="true" />
            </button>
            <button type="button" aria-label="Página siguiente" disabled={page.number + 1 >= page.totalPages} onClick={() => onPage(page.number + 1)}>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </nav>
        )}
      </header>
      {error ? (
        <p role="alert" className="monthly-movements__message">{error}</p>
      ) : loading && !movements ? (
        <p className="monthly-movements__message">Cargando movimientos…</p>
      ) : total === 0 ? (
        <p className="monthly-movements__message">No hubo altas ni bajas en {monthName(period)}.</p>
      ) : (
        <table className="monthly-movements__table" aria-busy={loading}>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Movimiento</th>
              <th scope="col">Motivo</th>
              <th scope="col">Colaborador</th>
              <th scope="col">Cliente · Proyecto</th>
              <th scope="col">Líder NPD</th>
            </tr>
          </thead>
          <tbody>
            {movements?.items.map((item) => {
              const hire = item.type === 'HIRE'
              return (
                <tr key={`${item.type}-${item.employee.id}-${item.date}`}>
                  <td>{formatDate(item.date)}</td>
                  <td>
                    <span className={`monthly-movements__chip monthly-movements__chip--${hire ? 'hire' : 'departure'}`}>
                      {hire ? 'Alta' : 'Baja'}
                    </span>
                  </td>
                  <td className={hire ? 'monthly-movements__muted' : undefined}>{item.reason.label}</td>
                  <td>{item.employee.name} #{item.employee.employeeNumber}</td>
                  <td>{[item.client, item.project].filter(Boolean).join(' · ') || 'Sin proyecto'}</td>
                  <td>{item.npdLead ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </section>
  )
}
