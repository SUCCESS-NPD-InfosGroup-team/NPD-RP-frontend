import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { AuthProvider } from '../../context/AuthContext'
import { fakeKeycloak } from '../../test/keycloakMock'

vi.mock('../../auth/keycloak', async () => (await import('../../test/keycloakMock')).fakeAuthModule)
vi.mock('../../pages/Tablero/ReporteMensualPage', () => ({
  ReporteMensualPage: () => <h2>Reporte mensual de ingresos y salidas</h2>,
}))
vi.mock('../../pages/Tablero/TableroPage', () => ({
  TableroPage: () => <h2>Resumen de recursos activos</h2>,
}))

function renderAtPath(path: string) {
  window.history.replaceState(null, '', path)
  return render(<AuthProvider><App /></AuthProvider>)
}

describe('Tablero route', () => {
  beforeEach(() => {
    fakeKeycloak.authenticated = true
    fakeKeycloak.tokenParsed = {
      ...fakeKeycloak.tokenParsed,
      realm_access: { roles: ['operations-administrator'] },
    }
  })

  it('renders the summary and marks Resumen active on /tablero', () => {
    renderAtPath('/tablero')

    expect(screen.getByRole('heading', { name: 'Tablero' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Resumen de recursos activos' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Resumen' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('tab', { name: 'Reporte mensual' })).not.toHaveAttribute('aria-current')
  })

  it('renders the monthly report and marks its tab active on /tablero/reporte-mensual', () => {
    renderAtPath('/tablero/reporte-mensual')

    expect(screen.getByRole('heading', { name: 'Tablero' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reporte mensual de ingresos y salidas' }))
      .toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Reporte mensual' })).toHaveAttribute('aria-current', 'page')
  })

  it('navigates between the summary and monthly report tabs', async () => {
    const user = userEvent.setup()
    renderAtPath('/tablero')

    await user.click(screen.getByRole('tab', { name: 'Reporte mensual' }))
    expect(await screen.findByRole('heading', { name: 'Reporte mensual de ingresos y salidas' }))
      .toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Resumen' }))
    expect(await screen.findByRole('heading', { name: 'Resumen de recursos activos' }))
      .toBeInTheDocument()
  })
})