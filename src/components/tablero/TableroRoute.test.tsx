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

  it('renders the legacy dashboard charts within their required providers', () => {
    render(<AuthProvider><App /></AuthProvider>)

    expect(screen.getByText('Resumen de recursos por servicio')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Cobertura de asignación' })).toBeInTheDocument()
  })
})
