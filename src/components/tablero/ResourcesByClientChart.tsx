import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DashboardSummary } from '../../services/dashboard.types'

interface ResourcesByClientChartProps {
  summary: DashboardSummary
}

const chartStyles = {
  backgroundColor: 'white',
  padding: '20px',
  borderRadius: '8px',
  border: '1px solid #E5E7EB',
}

export function ResourcesByClientChart({ summary }: Readonly<ResourcesByClientChartProps>) {
  const assignedResources = summary.clients.reduce((total, client) => total + client.resources, 0)
  const withoutProject = summary.indicators.activeResources - assignedResources
  const axisWidth = Math.max(120, ...summary.clients.map(({ name }) => name.length * 8 + 16))
  const chartLabel = summary.clients.length === 0
    ? 'Recursos por cliente. No hay clientes con colaboradores.'
    : `Recursos por cliente: ${summary.clients.map(({ name, resources }) => `${name}: ${resources}`).join('; ')}`

  return (
    <section className="resources-by-client" style={chartStyles}>
      <h3 className="resources-by-client__title">Recursos por cliente</h3>
      <div
        className="resources-by-client__chart"
        role="img"
        aria-label={chartLabel}
        style={{ height: Math.max(280, summary.clients.length * 38) }}
      >
        {summary.clients.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summary.clients}
              layout="vertical"
              margin={{ top: 8, right: 24, bottom: 8, left: 8 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
              <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="name"
                width={axisWidth}
                tick={{ fontSize: 12 }}
                tickLine={false}
                interval={0}
              />
              <Tooltip />
              <Bar dataKey="resources" name="Recursos" radius={[0, 6, 6, 0]}>
                {summary.clients.map((client) => (
                  <Cell
                    key={client.id}
                    fill={client.internal ? '#7C3AED' : '#1E40AF'}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="resources-by-client__empty">No hay clientes con colaboradores.</p>
        )}
      </div>
      <p className="resources-by-client__note">{withoutProject} sin proyecto</p>
      <table className="dashboard-visually-hidden">
        <caption>Recursos por cliente</caption>
        <thead>
          <tr>
            <th scope="col">Cliente</th>
            <th scope="col">Tipo de cliente</th>
            <th scope="col">Recursos</th>
          </tr>
        </thead>
        <tbody>
          {summary.clients.map((client) => (
            <tr key={client.id}>
              <th scope="row">{client.name}</th>
              <td>{client.internal ? 'Interno' : 'Externo'}</td>
              <td>{client.resources}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
