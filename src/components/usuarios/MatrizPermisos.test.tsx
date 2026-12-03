import { render, screen, within } from '@testing-library/react'
import { AuthProvider } from '../../context/AuthContext'
import { fakeKeycloak } from '../../test/keycloakMock'
import { MatrizPermisos } from './MatrizPermisos'
import { vi } from 'vitest'

vi.mock('../../auth/keycloak', async () => (await import('../../test/keycloakMock')).fakeAuthModule)

function renderForRole(role: string | undefined) {
  fakeKeycloak.authenticated = true
  fakeKeycloak.tokenParsed = {
    ...fakeKeycloak.tokenParsed,
    realm_access: { roles: role ? [role] : [] },
  }
  return render(<AuthProvider><MatrizPermisos /></AuthProvider>)
}

describe('MatrizPermisos', () => {
  it('renders the fixed matrix, legend and the three role columns for Operations', () => {
    renderForRole('operations-administrator')

    expect(screen.getByRole('heading', { name: 'Matriz de permisos' })).toBeInTheDocument()
    expect(screen.getByText('Fija para el MVP. Agrupada por pantalla. Se aplica en pantallas, API, exportaciones y correos.'))
      .toBeInTheDocument()
    expect(screen.getByText('ve y modifica')).toBeInTheDocument()
    expect(screen.getByText('ve y exporta')).toBeInTheDocument()
    expect(screen.getByText('la pantalla no aparece en su menú')).toBeInTheDocument()

    const table = screen.getByRole('table', { name: 'Matriz de permisos por pantalla y acciones' })
    expect(within(table).getByRole('columnheader', { name: 'Operations administrator' }))
      .toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Sales / Customer Success' }))
      .toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Guest' }))
      .toBeInTheDocument()
    expect(within(table).getAllByText('Completo').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('Solo lectura').length).toBeGreaterThan(0)
    expect(within(table).getAllByText('Sin acceso').length).toBeGreaterThan(0)
  })

  it('shows Yes/No action icons for project and user actions', () => {
    renderForRole('operations-administrator')
    const table = screen.getByRole('table')
    const projectRead = within(table).getByRole('row', { name: 'Ver y exportar Sí Sí Sí' })
    const projectEdit = within(table).getByRole('row', { name: 'Crear y editar proyectos Sí No No' })
    const projectAssign = within(table).getByRole('row', { name: 'Asignar, mover y quitar colaboradores Sí No No' })
    const usersManage = within(table).getByRole('row', { name: 'Crear, editar y desactivar usuarios Sí No No' })

    expect(within(projectRead).getAllByRole('img', { name: 'Sí' })).toHaveLength(3)
    for (const row of [projectEdit, projectAssign, usersManage]) {
      expect(within(row).getAllByRole('img', { name: 'Sí' })).toHaveLength(1)
      expect(within(row).getAllByRole('img', { name: 'No' })).toHaveLength(2)
    }
  })

  it.each(['guest', 'customer-success', 'npd-leader', undefined])(
    'does not show the matrix to %s',
    (role) => {
      renderForRole(role)

      expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
        .toBeInTheDocument()
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
    },
  )
})
