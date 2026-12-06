import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { AuthProvider } from '../../context/AuthContext'
import { fakeKeycloak } from '../../test/keycloakMock'

vi.mock('../../auth/keycloak', async () => (await import('../../test/keycloakMock')).fakeAuthModule)
vi.mock('./DashboardSummarySection', () => ({
  DashboardSummarySection: () => <p>Resumen de recursos por servicio</p>,
}))

describe('Tablero route', () => {
  beforeEach(() => {
    fakeKeycloak.authenticated = true
    fakeKeycloak.tokenParsed = {
      ...fakeKeycloak.tokenParsed,
      realm_access: { roles: ['operations-administrator'] },
    }
    window.history.replaceState(null, '', '/tablero')
  })

  it('renders the dashboard summary without resource-context providers', () => {
    render(<AuthProvider><App /></AuthProvider>)

    expect(screen.getByRole('heading', { name: 'Tablero' })).toBeInTheDocument()
    expect(screen.getByText('Resumen de recursos por servicio')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Cobertura de asignación' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Actividad mensual' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Top 5 clientes' })).not.toBeInTheDocument()
  })
})
