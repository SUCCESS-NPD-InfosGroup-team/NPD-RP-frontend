import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { CategoryResources } from '../../services/dashboard.types'
import { GENDER_NOT_SPECIFIED, percentOf } from './genderChart.utils'

const GENDER_COLORS = ['var(--dashboard-bar-fill)', 'var(--brand-navy)', 'var(--brand-orange-deep)']
const NOT_SPECIFIED_COLOR = 'var(--border-strong)'

interface GenderChartProps {
  data: CategoryResources[]
}

function colorOf(code: string, index: number): string {
  return code === GENDER_NOT_SPECIFIED ? NOT_SPECIFIED_COLOR : GENDER_COLORS[index % GENDER_COLORS.length]
}

/**
 * «Distribución por género» (HE-07-HU-04, SCRUM-110). Only aggregate data: the segments have no click
 * action and there is no list of people by gender (CA-03). «No especificado» is always listed, so people
 * without a gender are never dropped (CA-02).
 */
export function GenderChart({ data }: Readonly<GenderChartProps>) {
  const title = 'Distribución por género'
  const total = data.reduce((sum, { resources }) => sum + resources, 0)
  const entries = data.map((entry, index) => ({
    ...entry,
    color: colorOf(entry.code, index),
    percent: percentOf(entry.resources, total),
  }))
  const segments = entries.filter(({ resources }) => resources > 0)
  const chartLabel = total > 0
    ? `${title}: ${entries.map(({ label, resources, percent }) => `${label}: ${resources} (${percent} %)`).join('; ')}`
    : `${title}. Sin datos.`

  return (
    <section className="composition-chart gender-chart">
      <header className="composition-chart__header">
        <h2 className="composition-chart__title">{title}</h2>
        <p className="composition-chart__subtitle">Activos · solo totales</p>
      </header>
      <div className="composition-chart__plot gender-chart__plot">
        {total > 0 ? (
          <>
            <div className="gender-chart__donut" role="img" aria-label={chartLabel}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={segments}
                    dataKey="resources"
                    nameKey="label"
                    innerRadius="58%"
                    outerRadius="100%"
                    stroke="var(--surface-card)"
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {segments.map(({ code, color }) => (
                      <Cell key={code} fill={color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      border: '1px solid var(--border-default)',
                      borderRadius: 'var(--radius)',
                      fontFamily: 'var(--font-body)',
                      fontSize: 12,
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <span className="gender-chart__total" aria-hidden="true">
                <strong>{total}</strong>
                <span>Activos</span>
              </span>
            </div>
            <ul className="gender-chart__legend" aria-hidden="true">
              {entries.map(({ code, label, resources, percent, color }) => (
                <li key={code} className="gender-chart__legend-item">
                  <span className="gender-chart__swatch" style={{ background: color }} />
                  <span className="gender-chart__label">{label}</span>
                  <span className="gender-chart__value">{resources}</span>
                  <span className="gender-chart__percent">{percent} %</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="composition-chart__empty" role="img" aria-label={chartLabel}>Sin datos</p>
        )}
      </div>
      <table className="dashboard-visually-hidden">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">Género</th>
            <th scope="col">Recursos</th>
            <th scope="col">Porcentaje</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(({ code, label, resources, percent }) => (
            <tr key={code}>
              <th scope="row">{label}</th>
              <td>{resources}</td>
              <td>{percent} %</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
