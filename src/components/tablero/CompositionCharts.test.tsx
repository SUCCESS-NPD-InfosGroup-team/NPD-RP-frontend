import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CategoryResources, RoleResources } from '../../services/dashboard.types'
import { RoleChart } from './RoleChart'
import { SituationChart } from './SituationChart'
import { StatusChart } from './StatusChart'

const statuses: CategoryResources[] = [
  { code: 'ACTIVO', label: 'Activo', resources: 160 },
  { code: 'LICENCIA', label: 'Licencia', resources: 1 },
  { code: 'BAJA', label: 'Baja', resources: 0 },
]

const situations: CategoryResources[] = [
  { code: 'ASIGNADO', label: 'Asignado', resources: 151 },
  { code: 'PENDIENTE_CONFIRMACION', label: 'Pendiente de confirmación', resources: 7 },
  { code: 'SIN_PROYECTO', label: 'Sin proyecto', resources: 2 },
  { code: 'LIDER_NPD', label: 'Líder NPD', resources: 1 },
]

const roles: RoleResources[] = [
  { id: '3', name: 'QA Funcional', resources: 72 },
  { id: '5', name: 'QA Automatizador', resources: 20 },
  { id: '8', name: 'Analista de Sistemas de Negocios Jr.', resources: 13 },
  { id: '9', name: 'Consultor Administrador de Proyectos', resources: 3 },
  { id: '12', name: 'Consultor de Análisis de Sistemas', resources: 2 },
  { id: '14', name: 'Analista de Datos', resources: 1 },
  { id: '17', name: 'Especialista de Soporte', resources: 1 },
]

describe('StatusChart', () => {
  it('renders labels and resource values from the API data', () => {
    render(<StatusChart data={statuses} />)

    expect(screen.getByRole('heading', { name: 'Recursos por estado' })).toBeInTheDocument()
    expect(screen.getByText('Todos los registros')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Recursos por estado: Activo: 160; Licencia: 1; Baja: 0' }))
      .toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Recursos por estado' })
    expect(within(table).getByRole('row', { name: 'Activo 160' })).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: 'Licencia 1' })).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: 'Baja 0' })).toBeInTheDocument()
  })

  it('shows the empty message when every status has zero resources', () => {
    render(<StatusChart data={statuses.map((status) => ({ ...status, resources: 0 }))} />)

    expect(screen.getByText('Sin datos')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Recursos por estado. Sin datos.' })).toBeInTheDocument()
  })
})

describe('SituationChart', () => {
  it('renders the long API labels and the required subtitle', () => {
    render(<SituationChart data={situations} />)

    expect(screen.getByText('Activos · calculada con el proyecto y la fecha fin')).toBeInTheDocument()
    expect(screen.getByRole('img', {
      name: /Pendiente de confirmación: 7; Sin proyecto: 2; Líder NPD: 1/,
    })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Recursos por situación' })
    expect(within(table).getByText('Pendiente de confirmación')).toBeInTheDocument()
  })

  it('shows the empty message when every situation has zero resources', () => {
    render(<SituationChart data={situations.map((situation) => ({ ...situation, resources: 0 }))} />)

    expect(screen.getByText('Sin datos')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Recursos por situación. Sin datos.' })).toBeInTheDocument()
  })
})

describe('RoleChart', () => {
  it('renders the first five roles and a grouped remainder', () => {
    render(<RoleChart data={roles} withoutRoleResources={46} />)

    expect(screen.getByText('Activos · rol actual en cliente')).toBeInTheDocument()
    expect(screen.getByRole('img', {
      name: /Otros roles \(2\): 2; No especificado: 46/,
    })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Recursos por rol' })
    expect(within(table).getByText('QA Funcional')).toBeInTheDocument()
    expect(within(table).getByText('Otros roles (2)')).toBeInTheDocument()
    expect(within(table).getByRole('row', { name: 'No especificado 46' })).toBeInTheDocument()
    expect(within(table).queryByText('Analista de Datos')).not.toBeInTheDocument()
  })

  it('shows the empty message when no roles are returned', () => {
    render(<RoleChart data={[]} withoutRoleResources={0} />)

    expect(screen.getByText('Sin datos')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Recursos por rol. Sin datos.' })).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'Recursos por rol' })).toBeInTheDocument()
  })
})
