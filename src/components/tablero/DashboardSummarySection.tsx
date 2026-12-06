import './dashboard.css'
import { DashboardCards } from './DashboardCards'
import { ResourcesByClientChart } from './ResourcesByClientChart'
import { useDashboardSummary } from './useDashboardSummary'

export function DashboardSummarySection() {
  const { state, retry } = useDashboardSummary()

  if (state.status === 'loading') {
    return <p className="dashboard-summary__message" role="status">Cargando Tablero…</p>
  }

  if (state.status === 'forbidden') {
    return <p className="dashboard-summary__message" role="alert">No tienes permiso para ver el Tablero</p>
  }

  if (state.status === 'error') {
    return (
      <div className="dashboard-summary__message" role="alert">
        <p>No se pudo cargar el Tablero.</p>
        <button className="dashboard-summary__retry" type="button" onClick={retry}>Reintentar</button>
      </div>
    )
  }

  return (
    <section className="dashboard-summary">
      <DashboardCards indicators={state.summary.indicators} />
      <ResourcesByClientChart summary={state.summary} />
    </section>
  )
}
