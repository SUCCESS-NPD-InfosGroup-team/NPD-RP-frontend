import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { DashboardSummary } from '../../services/dashboard.types'

interface ResourcesByClientChartProps {
  summary: DashboardSummary
}

export function ResourcesByClientChart({ summary }: Readonly<ResourcesByClientChartProps>) {
  const assignedResources = summary.clients.reduce((total, client) => total + client.resources, 0)
  const withoutProject = summary.indicators.activeResources - assignedResources
  const axisWidth = Math.max(120, ...summary.clients.map(({ name }) => name.length * 8 + 12))
  const chartLabel = summary.clients.length === 0
    ? 'Recursos por cliente. No hay clientes con colaboradores.'
    : `Recursos por cliente: ${summary.clients
      .map(({ name, resources, internal }) => `${name}${internal ? ' (interno)' : ''}: ${resources}`)
      .join('; ')}`
  const chartHeight = summary.clients.length > 0
    ? summary.clients.length * 28.84 + 24
    : 64

  return (
    <section className="resources-by-client">
      <header className="resources-by-client__header">
        <h2 className="resources-by-client__title">Recursos por cliente</h2>
        <p className="resources-by-client__subtitle">
          Activos con proyecto · cada colaborador está en un solo proyecto
        </p>
      </header>
      <div
        className="resources-by-client__chart"
        role="img"
        aria-label={chartLabel}
        style={{ height: chartHeight }}
      >
        {summary.clients.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={summary.clients}
              layout="vertical"
              barCategoryGap={10}
              margin={{ top: 10, right: 40, bottom: 14, left: 8 }}
            >
              <XAxis type="number" hide allowDecimals={false} domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="name"
                width={axisWidth}
                tick={{ fontFamily: 'var(--font-body)', fontSize: 13, fill: 'var(--text-primary)' }}
                tickLine={false}
                axisLine={false}
                interval={0}
              />
              <Tooltip
                cursor={{ fill: 'transparent' }}
                contentStyle={{
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius)',
                  fontFamily: 'var(--font-body)',
                  fontSize: 12,
                }}
              />
              <Bar
                dataKey="resources"
                name="Recursos"
                barSize={16}
                background={{ fill: 'var(--dashboard-bar-track)', radius: 3 }}
                radius={[0, 3, 3, 0]}
              >
                <LabelList
                  dataKey="resources"
                  position="right"
                  style={{
                    fill: 'var(--text-primary)',
                    fontFamily: 'var(--font-display)',
                    fontSize: 15,
                    fontWeight: 700,
                  }}
                />
                {summary.clients.map((client) => (
                  <Cell
                    key={client.id}
                    fill={client.internal
                      ? 'var(--dashboard-bar-fill-internal)'
                      : 'var(--dashboard-bar-fill)'}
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
