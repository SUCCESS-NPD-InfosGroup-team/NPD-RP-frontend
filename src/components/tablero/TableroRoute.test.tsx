import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { AuthProvider } from '../../context/AuthContext'
import { fakeKeycloak } from '../../test/keycloakMock'

vi.mock('../../auth/keycloak', async () => (await import('../../test/keycloakMock')).fakeAuthModule)
vi.mock('../../pages/Tablero/ReporteMensualPage', () => ({
  ReporteMensualPage: () => <h1>Tablero — Reporte mensual de ingresos y salidas</h1>,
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

  it('renders the monthly report view on /tablero without resource-context providers', () => {
    render(<AuthProvider><App /></AuthProvider>)

    expect(
      screen.getByRole('heading', { name: 'Tablero — Reporte mensual de ingresos y salidas' }),
    ).toBeInTheDocument()
  })
})