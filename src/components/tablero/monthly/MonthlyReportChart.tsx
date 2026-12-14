import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthlySeriesPoint } from '../../../services/monthlyReports'
import { axisLabel, monthName, periodLabel } from './monthlyReport.format'

const HIRES = 'var(--brand-navy)'
const DEPARTURES = '#ff9a66'

interface MonthlyReportChartProps {
  series: MonthlySeriesPoint[]
  selectedPeriod: string
}

/** Barras pareadas de altas y bajas de los últimos 12 meses, con el mes elegido resaltado (CA-01). */
export function MonthlyReportChart({ series, selectedPeriod }: Readonly<MonthlyReportChartProps>) {
  const data = series.map((point, index) => ({ ...point, label: axisLabel(point.period, index) }))
  const description = series
    .map(({ period, hires, departures }) =>
      hires === null ? `${periodLabel(period)}: sin reporte` : `${periodLabel(period)}: ${hires} altas, ${departures} bajas`,
    )
    .join('; ')

  return (
    <section className="monthly-report__chart" aria-label="Altas y bajas de los últimos 12 meses">
      <div className="monthly-report__plot" role="img" aria-label={description}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="38%" margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <XAxis
              dataKey="label"
              interval={0}
              tickLine={false}
              axisLine={{ stroke: 'var(--border-default)' }}
              tick={{ fontFamily: 'var(--font-body)', fontSize: 12, fill: 'var(--text-primary)' }}
            />
            <YAxis hide allowDecimals={false} />
            <Tooltip cursor={{ fill: 'var(--surface-group)' }} labelFormatter={(_, payload) => periodLabel(payload?.[0]?.payload?.period ?? '')} />
            <Bar dataKey="hires" name="Altas" fill={HIRES} radius={[2, 2, 0, 0]} isAnimationActive={false}>
              {data.map((point) => (
                <Cell key={point.period} stroke={point.period === selectedPeriod ? 'var(--text-primary)' : undefined} strokeWidth={2} />
              ))}
            </Bar>
            <Bar dataKey="departures" name="Bajas" fill={DEPARTURES} radius={[2, 2, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="monthly-report__legend">
        <span className="monthly-report__swatch monthly-report__swatch--hires" aria-hidden="true" />
        Altas
        <span className="monthly-report__swatch monthly-report__swatch--departures" aria-hidden="true" />
        Bajas
        <span className="monthly-report__legend-note">Últimos 12 meses · {monthName(selectedPeriod)} resaltado</span>
      </p>
    </section>
  )
}
