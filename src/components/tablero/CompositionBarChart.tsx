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
import type { RoleChartEntry } from './roleChart.utils'

interface CompositionBarChartProps {
  data: RoleChartEntry[]
  title: string
  subtitle: string
}

export function CompositionBarChart({
  data,
  title,
  subtitle,
}: Readonly<CompositionBarChartProps>) {
  const hasData = data.some(({ resources }) => resources > 0)
  const axisWidth = Math.max(120, ...data.map(({ label }) => label.length * 7 + 12))
  const chartLabel = hasData
    ? `${title}: ${data.map(({ label, resources }) => `${label}: ${resources}`).join('; ')}`
    : `${title}. Sin datos.`
  const chartHeight = data.length * 28.84 + 24

  return (
    <section className="composition-chart">
      <header className="composition-chart__header">
        <h2 className="composition-chart__title">{title}</h2>
        <p className="composition-chart__subtitle">{subtitle}</p>
      </header>
      <div
        className="composition-chart__plot"
        role="img"
        aria-label={chartLabel}
        style={{ height: chartHeight }}
      >
        {hasData ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              barCategoryGap={10}
              margin={{ top: 0, right: 40, bottom: 0, left: 0 }}
            >
              <XAxis type="number" hide allowDecimals={false} domain={[0, 'dataMax']} />
              <YAxis
                type="category"
                dataKey="label"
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
                minPointSize={3}
                background={{ fill: 'var(--dashboard-bar-track)', radius: 3 }}
                radius={[0, 3, 3, 0]}
                fill="var(--dashboard-bar-fill)"
              >
                {data.map(({ key, resources }) => (
                  <Cell
                    key={key}
                    fill={resources === 0 ? 'transparent' : 'var(--dashboard-bar-fill)'}
                  />
                ))}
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
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="composition-chart__empty">Sin datos</p>
        )}
      </div>
      <table className="dashboard-visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Categoría</th>
            <th scope="col">Recursos</th>
          </tr>
        </thead>
        <tbody>
          {data.map(({ key, label, resources }) => (
            <tr key={key}>
              <th scope="row">{label}</th>
              <td>{resources}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
