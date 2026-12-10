import type { RoleResources } from '../../services/dashboard.types'
import { CompositionBarChart } from './CompositionBarChart'
import { groupRolesForChart } from './roleChart.utils'

interface RoleChartProps {
  data: RoleResources[]
  withoutRoleResources: number
}

export function RoleChart({ data, withoutRoleResources }: Readonly<RoleChartProps>) {
  return (
    <CompositionBarChart
      data={[
        ...groupRolesForChart(data),
        {
          key: 'no-role',
          label: 'No especificado',
          resources: withoutRoleResources,
        },
      ]}
      title="Recursos por rol"
      subtitle="Activos · rol actual en cliente"
    />
  )
}
