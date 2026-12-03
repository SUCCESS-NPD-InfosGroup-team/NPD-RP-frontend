import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { AuthProvider, useAuth } from '../../context/AuthContext'
import { fakeKeycloak } from '../../test/keycloakMock'
import App from '../../App'
import { Header } from './Header'
import {
  canRegisterResources,
  canAccessNavigationItem,
  getNavigationForRole,
  NAVIGATION_ITEMS,
} from './roleNavigation'
import type { OperationsStatus, Role } from '../../types'
import { vi } from 'vitest'

vi.mock('../../auth/keycloak', async () => (await import('../../test/keycloakMock')).fakeAuthModule)

// MOCKS PARA EVITAR QUE EL GANTT Y TU PÁGINA ROMPAN LOS TESTS DE LAYOUT
vi.mock('../recursos/RecursosGantt', () => ({
  RecursosGantt: () => 'Mock Gantt'
}))

vi.mock('../../pages/Recursos/ResourcesPage', () => ({
  ResourcesPage: () => <h1>Recursos</h1>
}))

// Step 1 of «Registrar recurso» (SCRUM-84): its own tests cover the drawer
vi.mock('../recursos/ProjectPickerDrawer', () => ({
  ProjectPickerDrawer: ({ open, onContinue, onRegisterNpdLead, onClose }: { open: boolean; onContinue: (choice: { kind: 'none' }) => void; onRegisterNpdLead?: () => void; onClose: () => void }) => (
    open ? (
      <div role="dialog" aria-label="Paso 1">
        <button type="button" onClick={() => onContinue({ kind: 'none' })}>Continuar sin proyecto</button>
        <button type="button" onClick={onRegisterNpdLead}>Registrar Líder NPD</button>
        <button type="button" onClick={onClose}>Cerrar paso 1</button>
      </div>
    ) : null
  ),
}))

vi.mock('../../hooks/useHistoryAuditLog', () => ({
  useHistoryAuditLog: () => ({ loading: false, refetch: vi.fn() }),
}))

vi.mock('../../hooks/useResourceDetail', () => ({
  useResourceDetail: () => ({
    resource: { name: 'Ana Torres', employeeNumber: '1045' },
    loading: false,
    error: undefined,
    refetch: vi.fn(),
  }),
}))

const apiFetchMock = vi.hoisted(() => vi.fn().mockResolvedValue({ ok: false }))
vi.mock('../../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../services/api')>()
  return { ...actual, apiFetch: apiFetchMock }
})

const roleCases: Array<[Role, string[]]> = [
  [
    'operations-administrator',
    ['Recursos', 'Proyectos', 'Tablero', 'Vacaciones', 'Infosweb', 'Usuarios', 'Avisos', 'Auditoría'],
  ],
  ['guest', ['Recursos', 'Proyectos']],
  ['customer-success', ['Recursos', 'Proyectos', 'Vacaciones']],
  ['npd-leader', ['Recursos', 'Proyectos', 'Vacaciones']],
]

interface AppOptions {
  onRegisterResource?: () => void
  onLogout?: () => void | Promise<void>
  unreadNotificationCount?: number
  displayName?: string
  operationsStatus?: OperationsStatus
}

function setAuthState(role: unknown, displayName = 'Juan David Vela Coronado') {
  const roles: unknown[] = Array.isArray(role)
    ? role
    : role === undefined || role === null
      ? []
      : [role]
  fakeKeycloak.tokenParsed = {
    preferred_username: 'juan.david',
    name: displayName,
    email: 'juan.david@example.test',
    realm_access: { roles },
  }
}

function renderForRole(
  role: unknown,
  path = '/recursos',
  options: AppOptions = {},
  routeState?: unknown,
) {
  const { displayName, ...appOptions } = options
  setAuthState(role, displayName)
  window.history.replaceState(
    routeState === undefined ? null : { usr: routeState, key: 'test-route-state' },
    '',
    path,
  )
  return render(
    <AuthProvider>
      <App {...appOptions} />
    </AuthProvider>,
  )
}

describe('role-based navigation', () => {
  it('prevents repeated logout clicks in the shared header', async () => {
    let resolveLogout: (() => void) | undefined
    fakeKeycloak.logout.mockImplementation(
      () => new Promise<void>((resolve) => { resolveLogout = resolve }),
    )

    render(
      <AuthProvider>
        <Header />
      </AuthProvider>,
    )

    const logoutButton = screen.getByRole('button', { name: /cerrar sesión/i })
    await userEvent.click(logoutButton)

    expect(logoutButton).toBeDisabled()
    expect(fakeKeycloak.logout).toHaveBeenCalledOnce()
    resolveLogout?.()
  })

  it.each(roleCases)('shows only the permitted menu entries for %s', (role, labels) => {
    renderForRole(role)
    const navigation = screen.getByRole('navigation', { name: 'Navegación principal' })

    for (const label of labels) {
      expect(within(navigation).getByRole('link', { name: new RegExp(label) }))
        .toBeInTheDocument()
    }

    const allLabels = roleCases[0][1]
    for (const label of allLabels) {
      if (!labels.includes(label)) {
        expect(within(navigation).queryByRole('link', { name: new RegExp(label) }))
          .not.toBeInTheDocument()
      }
    }
  })

  it('shows the resource registration action to Operations administrator', () => {
    renderForRole('operations-administrator', '/recursos', {
      onRegisterResource: vi.fn(),
    })
    expect(screen.getByRole('button', { name: /Registrar recurso/ })).toBeInTheDocument()
  })

  it.each(['guest', 'customer-success', 'npd-leader'] as Role[])(
    'hides resource registration from %s',
    (role) => {
      renderForRole(role, '/recursos', { onRegisterResource: vi.fn() })
      expect(screen.queryByRole('button', { name: /Registrar recurso/ }))
        .not.toBeInTheDocument()
    },
  )

  it('calls the real resource registration handler', async () => {
    const user = userEvent.setup()
    const onRegister = vi.fn()
    renderForRole('operations-administrator', '/recursos', {
      onRegisterResource: onRegister,
    })

    await user.click(screen.getByRole('button', { name: /Registrar recurso/ }))
    expect(onRegister).toHaveBeenCalledOnce()
  })

  it('opens step 1 over the current page and goes to step 2 with the choice (SCRUM-84, CA-14)', async () => {
    const user = userEvent.setup()
    renderForRole('operations-administrator')

    expect(screen.queryByRole('dialog', { name: 'Paso 1' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Registrar recurso/ }))
    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeInTheDocument()
    await user.click(within(screen.getByRole('dialog', { name: 'Paso 1' })).getByRole('button', { name: 'Cerrar paso 1' }))
    expect(screen.queryByRole('dialog', { name: 'Paso 1' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Registrar recurso/ }))
    await user.click(screen.getByRole('button', { name: 'Continuar sin proyecto' }))
    expect(window.location.pathname + window.location.search).toBe('/recursos/nuevo?proyecto=ninguno')
    expect(await screen.findByRole('heading', { name: 'Registrar recurso', level: 1 })).toBeInTheDocument()
  })

  it('goes from step 1 to the NPD lead registration (SCRUM-242)', async () => {
    const user = userEvent.setup()
    renderForRole('operations-administrator')

    await user.click(screen.getByRole('button', { name: /Registrar recurso/ }))
    await user.click(screen.getByRole('button', { name: 'Registrar Líder NPD' }))
    expect(window.location.pathname).toBe('/recursos/nuevo/lider-npd')
    expect(screen.queryByRole('dialog', { name: 'Paso 1' })).not.toBeInTheDocument()
  })

  it.each(roleCases)('hides global search until resource API search is available: %s', (role) => {
    renderForRole(role)

    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('shows resource registration for Operations administrator without a handler', () => {
    renderForRole('operations-administrator')

    expect(screen.getByRole('button', { name: /Registrar recurso/ }))
      .not.toBeDisabled()
  })

  it('does not render search for a role without navigation access', () => {
    renderForRole(undefined)

    expect(screen.queryByRole('search')).not.toBeInTheDocument()
  })

  it('does not invent notification or user data', () => {
    renderForRole('operations-administrator')

    expect(screen.getAllByRole('link', { name: 'Avisos' })).toHaveLength(2)
    expect(screen.queryByText('4', { selector: '.notification-count' }))
      .not.toBeInTheDocument()
  })

  it('does not show a notification badge for a real zero count', () => {
    renderForRole('operations-administrator', '/recursos', {
      unreadNotificationCount: 0,
    })

    expect(screen.queryByText('0', { selector: '.notification-count' }))
      .not.toBeInTheDocument()
  })

  it('invokes the supplied logout callback', async () => {
    const user = userEvent.setup()
    const onLogout = vi.fn()
    renderForRole('guest', '/recursos', { onLogout })

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(onLogout).toHaveBeenCalledOnce()
  })

  it('shows a notification count only when unread-count data is provided', () => {
    const { rerender } = renderForRole('operations-administrator', '/recursos', {
      unreadNotificationCount: 3,
    })

    expect(screen.getByRole('link', { name: 'Avisos: 3 sin leer' }))
      .toBeInTheDocument()
    expect(screen.getByText('3', { selector: '.notification-count' }))
      .toBeInTheDocument()

    rerender(
      <AuthProvider>
        <App />
      </AuthProvider>,
    )
    expect(screen.getAllByRole('link', { name: 'Avisos' })).toHaveLength(2)
    expect(screen.queryByText('4', { selector: '.notification-count' }))
      .not.toBeInTheDocument()
  })

  it('shows supplied operations data and token profile information', () => {
    renderForRole('guest', '/recursos', {
      displayName: 'Ana Pérez',
      operationsStatus: {
        activeResources: 42,
        clientCount: 3,
        lastUpdatedAt: new Date('2026-10-15T10:00:00Z'),
        lastUpdatedBy: 'Ana Pérez',
        nextNotificationAt: new Date('2026-10-16T10:00:00Z'),
        sessionExpiresAt: new Date(0),
      },
    })

    expect(screen.getByRole('contentinfo', { name: 'Estado de operaciones' }))
      .toHaveTextContent('Última actualización de datos:')
    expect(screen.getByRole('contentinfo')).toHaveTextContent('42 recursos activos · — proyectos · 3 clientes')
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Próximo envío de avisos:')
    expect(screen.getByRole('contentinfo')).not.toHaveTextContent(/La sesión expira en/)
    expect(screen.getByText(/Ana Pérez/)).toBeInTheDocument()
    expect(screen.getByLabelText('Perfil de Ana Pérez')).toHaveTextContent('AP')
    expect(screen.queryByText(/161 recursos|16 clientes|28:41|María Pérez/))
      .not.toBeInTheDocument()
  })

  it('shows placeholders in the operations bar when real status is missing', () => {
    renderForRole('guest')

    const operationsBar = screen.getByRole('contentinfo', { name: 'Estado de operaciones' })
    expect(operationsBar).toHaveTextContent('Última actualización de datos: — por —')
    expect(operationsBar).toHaveTextContent('— recursos activos · — proyectos · — clientes')
    expect(operationsBar).toHaveTextContent('Próximo envío de avisos: —')
    expect(operationsBar).not.toHaveTextContent(/La sesión expira en/)
    expect(operationsBar).not.toHaveTextContent(/María Pérez|161|16 clientes|28:41|hoy 09:12|mañana 06:00/)
  })

  it('marks the current menu entry as the current page', () => {
    renderForRole('guest', '/recursos')

    const currentLink = screen.getByRole('link', { name: /Recursos/ })
    expect(currentLink).toHaveAttribute('aria-current', 'page')
    expect(currentLink).toHaveClass('is-active')
  })

  it.each(['/auditoria', '/auditoria/1045'])(
    'marks the audit menu entry active at %s',
    (path) => {
      renderForRole('operations-administrator', path)

      const currentLink = screen.getByRole('link', { name: /Auditoría/ })
      expect(currentLink).toHaveAttribute('aria-current', 'page')
      expect(currentLink).toHaveClass('is-active')
    },
  )

  it('keeps the resource identity in the audit breadcrumb', () => {
    renderForRole('operations-administrator', '/auditoria/1045')

    const breadcrumb = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(breadcrumb).getByRole('link', { name: 'Recursos' }))
      .toHaveAttribute('href', '/recursos')
    expect(breadcrumb).toHaveTextContent('Ana Torres #1045')
    expect(within(breadcrumb).getByText('Auditoría')).toHaveAttribute('aria-current', 'page')
  })

  it('returns to the audit selector when the resource was chosen from the audit tab', () => {
    renderForRole('operations-administrator', '/auditoria/1045', {}, {
      breadcrumbSource: 'audit-selector',
    })

    const breadcrumb = screen.getByRole('navigation', { name: 'Migas de pan' })
    expect(within(breadcrumb).getByRole('link', { name: 'Auditoría' }))
      .toHaveAttribute('href', '/auditoria')
    expect(breadcrumb).toHaveTextContent('Ana Torres #1045')
    expect(within(breadcrumb).getAllByText('Auditoría')).toHaveLength(2)
  })

  it.each([
    ['guest', '/auditoria'],
    ['guest', '/auditoria/1045'],
    ['customer-success', '/auditoria'],
    ['customer-success', '/auditoria/1045'],
    ['npd-leader', '/auditoria'],
    ['npd-leader', '/auditoria/1045'],
  ] as const)('denies audit URL access to %s at %s', (role, path) => {
    renderForRole(role, path)

    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
      .toBeInTheDocument()
  })

  it('keeps the requested presentation order for the administrator menu', () => {
    expect(getNavigationForRole('operations-administrator').map(({ label }) => label))
      .toEqual(['Recursos', 'Proyectos', 'Tablero', 'Vacaciones', 'Infosweb', 'Usuarios', 'Avisos', 'Auditoría'])
  })

  it('shows audit in the top navigation for the administrator', () => {
    renderForRole('operations-administrator')

    const navigation = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(navigation).queryByRole('link', { name: /Arribos próximos/ }))
      .not.toBeInTheDocument()
    expect(within(navigation).getByRole('link', { name: /Auditoría/ }))
      .toBeInTheDocument()
  })

  it('places main navigation in the top bar without a side panel', () => {
    renderForRole('guest')

    expect(
      within(screen.getByRole('banner')).getByRole('navigation', {
        name: 'Navegación principal',
      }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  })

  it.each(roleCases)('grants resource registration to %s when permitted', (role) => {
    setAuthState(role)

    function PermissionProbe() {
      const { roles } = useAuth()
      return (
        <output>
          {canRegisterResources(roles) ? 'registrable' : 'read only'}
        </output>
      )
    }

    render(<AuthProvider><PermissionProbe /></AuthProvider>)
    expect(
      screen.getByText(
        role === 'operations-administrator' ? 'registrable' : 'read only',
      ),
    ).toBeInTheDocument()
  })

  it('returns exactly the permitted navigation items for each role', () => {
    for (const [role, expectedLabels] of roleCases) {
      expect(getNavigationForRole(role).map(({ label }) => label)).toEqual(expectedLabels)
    }

    expect(NAVIGATION_ITEMS).toHaveLength(9)
    expect(canAccessNavigationItem('npd-leader', 'vacations')).toBe(true)
    expect(canAccessNavigationItem('customer-success', 'dashboard')).toBe(false)
    expect(canAccessNavigationItem('operations-administrator', 'audit')).toBe(true)
  })

  it('combines navigation permissions for multiple roles in token claims', () => {
    expect(getNavigationForRole(['guest', 'customer-success']).map(({ label }) => label))
      .toEqual(['Recursos', 'Proyectos', 'Vacaciones'])
    expect(canAccessNavigationItem(['guest', 'operations-administrator'], 'dashboard'))
      .toBe(true)
    expect(canRegisterResources(['guest', 'operations-administrator'])).toBe(true)
  })

  it.each([undefined, null, '', 'unknown-role', 'guest;admin'])(
    'fails closed for an absent or unknown role: %s',
    (role) => {
      expect(getNavigationForRole(role).map(({ label }) => label)).toEqual([])
      expect(canAccessNavigationItem(role, 'resources')).toBe(false)
      expect(canRegisterResources(role)).toBe(false)
    },
  )

  it('renders no links and denies a direct route when the role is absent', () => {
    renderForRole(undefined, '/tablero')

    expect(
      within(screen.getByRole('navigation', { name: 'Navegación principal' }))
        .queryAllByRole('link'),
    ).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'No tienes acceso a esta pantalla' }))
      .toBeInTheDocument()
  })

  it('does not turn a URL action parameter into registration permission', () => {
    renderForRole('guest', '/recursos?accion=registrar')

    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Registrar recurso/ }))
      .not.toBeInTheDocument()
  })
})

describe('authentication context', () => {
  it('reports an explicit error when used outside its provider', () => {
    function ContextProbe() {
      useAuth()
      return null
    }

    expect(() => render(<ContextProbe />)).toThrow(
      'useAuth must be used inside <AuthProvider>',
    )
  })

  it('loads status bar data from GET /operations-status (SCRUM-207, SCRUM-225)', async () => {
    apiFetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        lastUpdatedAt: '2026-10-07T09:12:00Z',
        lastUpdatedBy: 'María Pérez',
        nextNotificationAt: '2026-10-08T08:00:00Z',
        activeResources: 142,
        activeProjects: 31,
        activeClients: 12,
      }),
    })

    renderForRole('guest')

    const operationsBar = screen.getByRole('contentinfo', { name: 'Estado de operaciones' })
    expect(await within(operationsBar).findByText('María Pérez')).toBeInTheDocument()
    expect(operationsBar).toHaveTextContent('142 recursos activos · 31 proyectos · 12 clientes')
    expect(operationsBar).not.toHaveTextContent(/La sesión expira en/)
    expect(apiFetchMock).toHaveBeenCalledWith('planner', '/operations-status')
  })
})