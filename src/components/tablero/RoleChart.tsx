import type { RoleResources } from '../../services/dashboard.types'
import { CompositionBarChart } from './CompositionBarChart'
import { groupRolesForChart } from './roleChart.utils'

interface RoleChartProps {
  data: RoleResources[]
}

export function RoleChart({ data }: Readonly<RoleChartProps>) {
  return (
    <CompositionBarChart
      data={groupRolesForChart(data)}
      title="Recursos por rol"
      subtitle="Activos · rol actual en cliente"
    />
  )
}
