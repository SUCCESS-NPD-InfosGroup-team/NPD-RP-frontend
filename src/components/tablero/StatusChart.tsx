import type { CategoryResources } from '../../services/dashboard.types'
import { CompositionBarChart } from './CompositionBarChart'

interface StatusChartProps {
  data: CategoryResources[]
}

export function StatusChart({ data }: Readonly<StatusChartProps>) {
  return (
    <CompositionBarChart
      data={data.map(({ code, label, resources }) => ({ key: code, label, resources }))}
      title="Recursos por estado"
      subtitle="Todos los registros"
    />
  )
}
