import type { DashboardIndicators } from '../../services/dashboard.types'

interface DashboardCardsProps {
  indicators: DashboardIndicators
}

export function DashboardCards({ indicators }: Readonly<DashboardCardsProps>) {
  const internalCount = indicators.internalClients.length
  const internalLabel = internalCount === 1 ? 'interno' : 'internos'
  const internalSummary = internalCount > 0
    ? ` · ${internalCount} ${internalLabel}: ${indicators.internalClients.join(', ')}`
    : ''
  const cards = [
    {
      label: 'Recursos activos',
      value: indicators.activeResources,
      detail: `en ${indicators.clients} clientes`,
    },
    {
      label: 'Clientes',
      value: indicators.clients,
      detail: `en ${indicators.activeProjects} proyectos${internalSummary}`,
    },
    {
      label: 'Vencen en 30 días',
      value: indicators.dueIn30Days,
      detail: 'contratos, asignaciones y probatorias',
      danger: true,
    },
    {
      label: 'Rol no especificado',
      value: indicators.withoutClientRole,
      detail: `${indicators.withoutClientRolePercent} % de los recursos · revisar en el planner`,
    },
  ]

  return (
    <div className="dashboard-cards">
      {cards.map(({ label, value, detail, danger }) => (
        <article className="dashboard-card" key={label}>
          <h2 className="dashboard-card__label">{label}</h2>
          <p className={`dashboard-card__value${danger ? ' dashboard-card__value--danger' : ''}`}>{value}</p>
          <p className="dashboard-card__detail">{detail}</p>
        </article>
      ))}
    </div>
  )
}
