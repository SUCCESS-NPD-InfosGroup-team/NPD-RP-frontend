import type { CategoryResources } from '../../services/dashboard.types'
import { CompositionBarChart } from './CompositionBarChart'

interface SituationChartProps {
  data: CategoryResources[]
}

export function SituationChart({ data }: Readonly<SituationChartProps>) {
  return (
    <CompositionBarChart
      data={data.map(({ code, label, resources }) => ({ key: code, label, resources }))}
      title="Recursos por situación"
      subtitle="Activos · calculada con el proyecto y la fecha fin"
    />
  )
}
