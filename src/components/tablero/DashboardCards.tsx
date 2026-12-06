import type { DashboardIndicators } from '../../services/dashboard.types'

interface DashboardCardsProps {
  indicators: DashboardIndicators
}

export function DashboardCards({ indicators }: Readonly<DashboardCardsProps>) {
  const cards = [
    { label: 'Recursos activos', value: indicators.activeResources, color: '#E85D04' },
    { label: 'Clientes', value: indicators.clients, color: '#1E40AF' },
    { label: 'Vencen en 30 días', value: indicators.dueIn30Days, color: '#7C3AED' },
    { label: 'Rol no especificado', value: indicators.withoutClientRole, color: '#059669' },
  ]

  return (
    <div className="dashboard-cards">
      {cards.map(({ label, value, color }) => (
        <article className="dashboard-card" key={label} style={{ borderLeftColor: color }}>
          <h3 className="dashboard-card__label">{label}</h3>
          <p className="dashboard-card__value">{value}</p>
          {label === 'Clientes' && indicators.internalClients.length > 0 && (
            <p className="dashboard-card__detail">
              Clientes internos: {indicators.internalClients.join(', ')}
            </p>
          )}
          {label === 'Rol no especificado' && (
            <p className="dashboard-card__detail">{indicators.withoutClientRolePercent}% de recursos activos</p>
          )}
        </article>
      ))}
    </div>
  )
}
