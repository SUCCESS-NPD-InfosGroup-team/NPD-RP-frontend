import './dashboard.css'
import { DashboardCards } from './DashboardCards'
import { GenderChart } from './GenderChart'
import { RoleChart } from './RoleChart'
import { ResourcesByClientChart } from './ResourcesByClientChart'
import { SituationChart } from './SituationChart'
import { StatusChart } from './StatusChart'
import { UpcomingEndsPanel } from './UpcomingEndsPanel'
import { useDashboardSummary } from './useDashboardSummary'

export function DashboardSummarySection() {
  const { state, retry } = useDashboardSummary()

  if (state.status === 'loading') {
    return <output className="dashboard-summary__message">Cargando Tablero…</output>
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
      <div className="dashboard-charts">
        <ResourcesByClientChart summary={state.summary} />
        <div className="dashboard-charts__composition">
          <StatusChart data={state.summary.statuses} />
          <SituationChart data={state.summary.situations} />
          <RoleChart
            data={state.summary.roles}
            withoutRoleResources={state.summary.indicators.withoutClientRole}
          />
          <GenderChart data={state.summary.genders} />
        </div>
      </div>
      <UpcomingEndsPanel ends={state.summary.upcomingEnds} />
    </section>
  )
}
