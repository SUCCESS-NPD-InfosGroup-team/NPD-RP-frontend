import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { fakeKeycloak } from './test/keycloakMock'
import { vi } from 'vitest'

// 1. Mock del Gantt para que no falle en JSDOM
vi.mock('./components/recursos/RecursosGantt', () => ({
  RecursosGantt: () => 'Mock Gantt'
}))

// 2. Mock de ResourcesPage (devuelve solo el título para no romper los tests de enrutamiento)
vi.mock('./pages/Recursos/ResourcesPage', () => ({
  ResourcesPage: () => <h1>Recursos</h1>
}))
vi.mock('./pages/Recursos/CollaboratorTimelinePage', () => ({
  CollaboratorTimelinePage: () => <h1>Historial del colaborador</h1>,
}))
vi.mock('./pages/Tablero/TableroPage', () => ({
  TableroPage: () => <h2>Resumen de recursos activos y su distribución por cliente</h2>,
}))
vi.mock('./pages/Avisos/AvisosPage', () => ({
  AvisosPage: () => <h1>Avisos</h1>,
}))
vi.mock('./pages/Tablero/ReporteMensualPage', () => ({
  ReporteMensualPage: () => <h2>Reporte mensual de ingresos y salidas</h2>,
}))

vi.mock('./auth/keycloak', async () => (await import('./test/keycloakMock')).fakeAuthModule)

const routeCases = [
  ['/recursos', 'Recursos'],
  ['/arribos-proximos', 'Arribos próximos'],
  ['/tablero', 'Resumen de recursos activos y su distribución por cliente'],
  ['/tablero/reporte-mensual', 'Reporte mensual de ingresos y salidas'],
  ['/usuarios', 'Usuarios'],
  ['/avisos', 'Avisos'],
  ['/auditoria', 'Auditoría'],
  ['/recursos/1045/historial', 'Historial del colaborador'],
] as const

function setRoles(role: unknown) {
  const roles = Array.isArray(role) ? role : role === undefined ? [] : [role]
  fakeKeycloak.authenticated = true
  fakeKeycloak.tokenParsed = {
    ...fakeKeycloak.tokenParsed,
    realm_access: { roles },
  }
}

function renderAtPath(role: unknown, path: string) {
  setRoles(role)
  window.history.replaceState(null, '', path)
  return render(<AuthProvider><App /></AuthProvider>)
}

describe('App', () => {
  it('renders the signed-in user in the shared layout', () => {
    renderAtPath('operations-administrator', '/recursos')

    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeInTheDocument()
    expect(screen.getByLabelText('Perfil de Juan David Vela Coronado'))
      .toHaveTextContent('JD')
  })

  it('logs out through Keycloak and returns to the app origin', async () => {
    renderAtPath('operations-administrator', '/recursos')
    await userEvent.click(screen.getByRole('button', { name: /cerrar sesión/i }))

    expect(fakeKeycloak.logout).toHaveBeenCalledWith({
      redirectUri: window.location.origin,
    })
  })

  it('disables logout while the Keycloak request is pending', async () => {
    let resolveLogout: (() => void) | undefined
    fakeKeycloak.logout.mockImplementation(
      () => new Promise<void>((resolve) => { resolveLogout = resolve }),
    )
    renderAtPath('operations-administrator', '/recursos')
    const logoutButton = screen.getByRole('button', { name: /cerrar sesión/i })

    await userEvent.click(logoutButton)
    await userEvent.click(logoutButton)

    expect(fakeKeycloak.logout).toHaveBeenCalledOnce()
    expect(logoutButton).toBeDisabled()
    resolveLogout?.()
  })

  it('does not render the previous interface without an authenticated session', () => {
    fakeKeycloak.authenticated = false

    render(<AuthProvider><App /></AuthProvider>)

    expect(screen.queryByRole('navigation', { name: 'Navegación principal' }))
      .not.toBeInTheDocument()
  })
})

describe('App routes', () => {
  it.each([
    ['operations-administrator', ['Recursos', 'Proyectos', 'Tablero', 'Usuarios', 'Avisos', 'Auditoría']],
    ['customer-success', ['Recursos', 'Proyectos']],
    ['guest', ['Recursos', 'Proyectos']],
  ] as const)('shows the matrix menu for %s', (role, expectedLinks) => {
    renderAtPath(role, '/recursos')
    const navigation = screen.getByRole('navigation', { name: 'Navegación principal' })

    expect(screen.getAllByRole('link').filter((link) => navigation.contains(link))
      .map((link) => link.textContent?.trim())).toEqual(expectedLinks)
    expect(screen.queryByRole('link', { name: /Vacaciones|Infosweb/ }))
      .not.toBeInTheDocument()
  })

  it.each(routeCases)('renders the shared layout at %s', (path, title) => {
    renderAtPath('operations-administrator', path)

    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    if (path.startsWith('/tablero')) {
      expect(screen.getByRole('heading', { name: 'Tablero' })).toBeInTheDocument()
      expect(screen.getByRole('tablist', { name: 'Secciones del Tablero' })).toBeInTheDocument()
    }
    expect(screen.getByRole('navigation', { name: 'Navegación principal' }))
      .toBeInTheDocument()
    expect(screen.getByRole('contentinfo', { name: 'Estado de operaciones' }))
      .toHaveTextContent('Última actualización de datos: — por —')
    expect(screen.queryByText(/María Pérez|161 recursos|28:41|Vista previa/))
      .not.toBeInTheDocument()
  })

  it('lets Customer Success open a linkable history route under Recursos', () => {
    renderAtPath('customer-success', '/recursos/1045/historial')

    expect(screen.getByRole('heading', { name: 'Historial del colaborador' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Recursos' })).toHaveAttribute('aria-current', 'page')
  })

  it('redirects the root route to resources', () => {
    renderAtPath('guest', '/')

    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeInTheDocument()
  })

  it('navigates between the dashboard tabs', async () => {
    renderAtPath('operations-administrator', '/tablero')

    expect(screen.getByRole('tab', { name: 'Resumen' })).toHaveAttribute('aria-current', 'page')
    await userEvent.click(screen.getByRole('tab', { name: 'Reporte mensual' }))
    expect(await screen.findByRole('heading', { name: 'Reporte mensual de ingresos y salidas' }))
      .toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Reporte mensual' })).toHaveAttribute('aria-current', 'page')

    await userEvent.click(screen.getByRole('tab', { name: 'Resumen' }))
    expect(await screen.findByRole('heading', {
      name: 'Resumen de recursos activos y su distribución por cliente',
    })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Resumen' })).toHaveAttribute('aria-current', 'page')
  })

  it('renders nonfunctional controls without connected implementations', () => {
    renderAtPath('operations-administrator', '/recursos')

    expect(screen.getByRole('button', { name: 'Registrar recurso' }))
      .not.toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cerrar sesión' }))
      .toBeInTheDocument()
    expect(screen.getByRole('contentinfo', { name: 'Estado de operaciones' }))
      .toHaveTextContent('Última actualización de datos: — por —')
  })

  it.each([
    ['guest', '/tablero'],
    ['guest', '/tablero/reporte-mensual'],
    ['guest', '/usuarios'],
    ['guest', '/avisos'],
    ['customer-success', '/usuarios'],
    ['customer-success', '/tablero'],
    ['customer-success', '/avisos'],
    ['operations-administrator', '/vacaciones'],
    ['operations-administrator', '/infosweb'],
    ['npd-leader', '/tablero'],
    ['npd-leader', '/auditoria'],
    ['npd-leader', '/auditoria/1045'],
    ['guest', '/recursos/1045/historial'],
  ] as const)('denies direct access for %s at %s', (role, path) => {
    renderAtPath(role, path)

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
      .toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a Recursos' })).toHaveAttribute('href', '/recursos')
  })

  it.each([undefined, null, '', 'unknown-role'])(
    'denies direct access when role is absent or invalid: %s',
    (role) => {
      renderAtPath(role, '/recursos')

      expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
        .toBeInTheDocument()
    },
  )

  it('opens the register form for the operations administrator', () => {
    renderAtPath('operations-administrator', '/recursos/nuevo?proyecto=ninguno')

    expect(screen.getByRole('heading', { name: 'Registrar recurso' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
      .not.toBeInTheDocument()
  })

  it.each(['guest', 'customer-success', 'npd-leader', 'unknown-role'])(
    'denies the register form to %s',
    (role) => {
      renderAtPath(role, '/recursos/nuevo')

      expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
        .toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Registrar recurso' }))
        .not.toBeInTheDocument()
    },
  )

  it('shows a not-found state for an unknown route', () => {
    renderAtPath('guest', '/no-existe')

    expect(screen.getByRole('heading', { name: 'Pantalla no encontrada' }))
      .toBeInTheDocument()
  })
})