import { DashboardSummarySection } from '../../components/tablero/DashboardSummarySection'

export function TableroPage() {
  return (
    <main className="dashboard-page">
      <header className="dashboard-page__header">
        <h1>Tablero</h1>
        <p>Resumen de recursos activos y su distribución por cliente.</p>
      </header>
      <DashboardSummarySection />
    </main>
  )
}
