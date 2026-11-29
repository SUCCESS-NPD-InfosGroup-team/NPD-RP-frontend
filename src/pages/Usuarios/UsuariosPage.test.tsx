import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatCreatedAt, formatLastAccess, UsuariosPage } from './UsuariosPage'
import { MOCK_ROLES, UsersApiError } from '../../services/users'
import { setUnauthorizedRedirectSuppressed } from '../../services/api'
import type { Page, Problem, User } from '../../services/users.types'

const mockedApi = vi.hoisted(() => ({
  listRoles: vi.fn(),
  listUsers: vi.fn(),
  getUser: vi.fn(),
  createUser: vi.fn(),
  updateUser: vi.fn(),
  deleteUser: vi.fn(),
}))

const authState = vi.hoisted(() => ({
  roles: ['operations-administrator'],
  user: { username: 'maria', fullName: 'María', email: 'maria.perez@infosgroup.com' },
  logout: vi.fn().mockResolvedValue(undefined),
  logoutInProgress: false,
}))

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => authState,
}))

vi.mock('../../services/users', async () => {
  const actual = await vi.importActual<typeof import('../../services/users')>('../../services/users')
  return { ...actual, usersApi: mockedApi }
})

const users: User[] = [
  { id: 1, fullName: 'Ana María Ríos', email: 'ana.rios@infosgroup.com', role: 'npd-leader', state: 'PENDING', lastAccessAt: null, createdAt: '2026-10-20T14:00:00Z', createdBy: 'María Pérez', version: 0, employee: { id: 18, employeeNumber: '1105', status: 'ACTIVO', collaborators: 3 } },
  { id: 2, fullName: 'María Pérez', email: 'Maria.Perez@infosgroup.com', role: 'operations-administrator', state: 'ACTIVE', lastAccessAt: '2026-11-02T15:04:11Z', createdAt: '2026-10-21T14:00:00Z', createdBy: 'María Pérez', version: 1, employee: null },
]

function page(items: User[], number = 0, totalElements = items.length): Page<User> {
  return { items, page: { number, size: 25, totalElements, totalPages: Math.max(1, Math.ceil(totalElements / 25)) } }
}

function problem(overrides: Partial<Problem>): UsersApiError {
  return new UsersApiError({ status: 400, code: 'API_ERROR', title: 'Error', detail: 'Algo falló.', ...overrides })
}

async function renderLoaded() {
  render(<UsuariosPage />)
  await screen.findByText('2 usuarios')
}

function fillForm(fullName = 'Nueva persona', email = 'nueva@infosgroup.com') {
  fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
  fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: fullName } })
  fireEvent.change(screen.getByLabelText('Correo corporativo *'), { target: { value: email } })
  fireEvent.click(screen.getByRole('radio', { name: /Invitado/ }))
}

describe('UsuariosPage', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setUnauthorizedRedirectSuppressed(false)
    authState.roles = ['operations-administrator']
    authState.logout.mockReset().mockResolvedValue(undefined)
    authState.logoutInProgress = false
    mockedApi.listRoles.mockReset().mockResolvedValue(MOCK_ROLES)
    mockedApi.listUsers.mockReset().mockResolvedValue(page(users))
    mockedApi.getUser.mockReset().mockImplementation((id: number) => Promise.resolve(users.find((item) => item.id === id) ?? users[0]))
    mockedApi.createUser.mockReset().mockResolvedValue({
      id: 3, fullName: 'Nueva persona', email: 'nueva@infosgroup.com', role: 'guest', state: 'PENDING', lastAccessAt: null,
      createdAt: '2026-11-03T14:00:00Z', createdBy: 'María Pérez', version: 0, employee: null,
    })
    mockedApi.updateUser.mockReset()
    mockedApi.deleteUser.mockReset().mockResolvedValue(undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    setUnauthorizedRedirectSuppressed(false)
  })

  it.each([['guest'], ['npd-leader'], ['customer-success']])(
    'denies access to %s without calling the backend',
    (role) => {
      authState.roles = [role]
      render(<UsuariosPage />)
      expect(screen.getByText('No tienes acceso a esta pantalla')).toBeInTheDocument()
      expect(mockedApi.listUsers).not.toHaveBeenCalled()
      expect(mockedApi.listRoles).not.toHaveBeenCalled()
    },
  )

  it('shows the no-access screen when the backend answers 403', async () => {
    mockedApi.listUsers.mockRejectedValueOnce(problem({ status: 403, code: 'FORBIDDEN' }))
    render(<UsuariosPage />)
    expect(await screen.findByText('No tienes acceso a esta pantalla')).toBeInTheDocument()
  })

  it('shows the loading state', async () => {
    let resolveList: (value: Page<User>) => void = () => undefined
    mockedApi.listUsers.mockReturnValueOnce(new Promise<Page<User>>((resolve) => { resolveList = resolve }))
    render(<UsuariosPage />)
    expect(screen.getByText('Cargando usuarios…')).toBeInTheDocument()
    resolveList(page(users))
    expect(await screen.findByText('2 usuarios')).toBeInTheDocument()
  })

  it('shows the load error and retries', async () => {
    mockedApi.listUsers.mockRejectedValueOnce(problem({ status: 500, detail: 'Error interno.' }))
    render(<UsuariosPage />)
    expect(await screen.findByText('No se pudieron cargar los usuarios. Error interno.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('2 usuarios')).toBeInTheDocument()
    expect(mockedApi.listUsers).toHaveBeenCalledTimes(2)
  })

  it('shows a generic load error for network failures', async () => {
    mockedApi.listUsers.mockRejectedValueOnce(new TypeError('network'))
    render(<UsuariosPage />)
    expect(await screen.findByText('No se pudieron cargar los usuarios. Intenta nuevamente.')).toBeInTheDocument()
  })

  it('renders role names, states, last access and the current user', async () => {
    await renderLoaded()
    expect(mockedApi.listUsers).toHaveBeenCalledWith(0, 25)
    expect(screen.getByText('María Pérez (tú)')).toBeInTheDocument()
    expect(screen.getAllByText('Líder NPD').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Administrador de operaciones').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Pendiente').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Activo').length).toBeGreaterThan(0)
    expect(screen.getByText('Nunca')).toBeInTheDocument()
    expect(screen.getByText(formatLastAccess('2026-11-02T15:04:11Z'))).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'CREADO' })).toBeInTheDocument()
    expect(screen.getByText(formatCreatedAt(users[0].createdAt))).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Usuarios 2' })).toBeInTheDocument()
  })

  it('opens the edit modal and closes without a save notice when the user is unchanged', async () => {
    mockedApi.updateUser.mockResolvedValueOnce(users[0])
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar Ana María Ríos' }))
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText(/Creado/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedApi.updateUser).toHaveBeenCalledWith(1, {
      version: 0,
      fullName: 'Ana María Ríos',
      role: 'npd-leader',
    })
    expect(screen.queryByText(/Se guardaron los cambios/)).not.toBeInTheDocument()
    expect(mockedApi.listUsers).toHaveBeenCalledOnce()
  })

  it('shows a saved-name confirmation as a toast', async () => {
    mockedApi.updateUser.mockResolvedValueOnce({ ...users[0], fullName: 'Ana Ríos', version: 1 })
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar Ana María Ríos' }))
    fireEvent.change(await screen.findByLabelText('Nombre completo *'), { target: { value: 'Ana Ríos' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const toast = await screen.findByRole('status')
    expect(toast).toHaveClass('users-page__toast')
    expect(toast).toHaveTextContent('Se guardaron los cambios de Ana Ríos.')
  })

  it('shows the Figma deletion notice and refreshes the users list after deletion', async () => {
    mockedApi.listUsers
      .mockResolvedValueOnce(page(users))
      .mockResolvedValueOnce(page([users[1]!]))
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar Ana María Ríos' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar usuario' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Ana María Ríos se eliminó de la plataforma. Queda en la auditoría.')
    await waitFor(() => expect(mockedApi.listUsers).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog', { name: 'Sesión terminada' })).not.toBeInTheDocument()
    expect(authState.logout).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Ana María Ríos')).not.toBeInTheDocument()
  })

  it('shows a blocking session-ended dialog instead of the normal deletion notice when the administrator deletes their own account', async () => {
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar María Pérez' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Eliminar usuario' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }))

    const dialog = await screen.findByRole('dialog', { name: 'Sesión terminada' })
    expect(dialog).toHaveTextContent('Tu cuenta se eliminó de la plataforma. La sesión terminó; inicia sesión con otra cuenta para continuar.')
    expect(screen.queryByText('María Pérez se eliminó de la plataforma. Queda en la auditoría.')).not.toBeInTheDocument()
    await waitFor(() => expect(mockedApi.listUsers).toHaveBeenCalledTimes(2))
    expect(sessionStorage.getItem('npd.user-delete-notice')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    await waitFor(() => expect(authState.logout).toHaveBeenCalledOnce())
  })

  it('ends the session automatically after the session-ended dialog has been shown for a few seconds', async () => {
    await renderLoaded()
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Editar María Pérez' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }))
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar usuario' }))
    await act(async () => { await Promise.resolve() })

    expect(screen.getByRole('dialog', { name: 'Sesión terminada' })).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(5000) })
    expect(authState.logout).toHaveBeenCalledOnce()
  })

  it('shows the changed-role notice with the linked employee and collaborator count', async () => {
    mockedApi.updateUser.mockResolvedValueOnce({
      ...users[0],
      role: 'customer-success',
      version: 1,
      employee: { ...users[0].employee!, status: 'BAJA' },
    })
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar Ana María Ríos' }))
    fireEvent.change(await screen.findByLabelText('Rol *'), { target: { value: 'customer-success' } })
    expect(screen.getByText(/dejará de ser NPD Lead/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const collaboratorsLink = await screen.findByRole('link', { name: 'Ver sus colaboradores' })
    expect(document.querySelector('.users-page__role-notice')).toHaveTextContent('Ana María Ríos ahora es Customer Success. Reasigna sus 3 colaboradores a otro líder.')
    expect(collaboratorsLink.closest('output')).toHaveClass('users-page__toast')
    expect(collaboratorsLink).toHaveAttribute('title', 'Registro de empleado 18')
  })

  it('shows a blocking session-ended dialog when the administrator changes their own role', async () => {
    mockedApi.updateUser.mockResolvedValueOnce({ ...users[1], role: 'guest', version: 2 })
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Editar María Pérez' }))
    fireEvent.change(await screen.findByLabelText('Rol *'), { target: { value: 'guest' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    const dialog = await screen.findByRole('dialog', { name: 'Sesión terminada' })
    expect(dialog).toHaveTextContent('Tu rol cambió a Invitado.')
    expect(dialog).toHaveTextContent('Tu sesión se cerró por seguridad')
    expect(screen.queryByText('Rol cambiado: María Pérez ahora es Invitado.')).not.toBeInTheDocument()
    expect(sessionStorage.getItem('npd.user-role-change-notice')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    await waitFor(() => expect(authState.logout).toHaveBeenCalledOnce())
  })

  it('shows the role code when the roles could not be loaded', async () => {
    mockedApi.listRoles.mockRejectedValueOnce(new TypeError('network'))
    await renderLoaded()
    expect(screen.getByText('npd-leader')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    expect(screen.getByText('No se pudieron cargar los roles. Intenta nuevamente.')).toBeInTheDocument()
  })

  it('shows the empty state', async () => {
    mockedApi.listUsers.mockResolvedValueOnce(page([]))
    render(<UsuariosPage />)
    expect(await screen.findByText('No hay usuarios para mostrar.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument()
  })

  it('requests the next page from the backend', async () => {
    mockedApi.listUsers
      .mockResolvedValueOnce(page(users, 0, 27))
      .mockResolvedValueOnce(page([users[0]], 1, 27))
    render(<UsuariosPage />)
    expect(await screen.findByText('1–25 de 27')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(await screen.findByText('26–27 de 27')).toBeInTheDocument()
    expect(mockedApi.listUsers).toHaveBeenLastCalledWith(1, 25)
  })

  it('validates the form with the backend messages', async () => {
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByText('Escribe el nombre completo.')).toBeInTheDocument()
    expect(screen.getByText('Escribe el correo.')).toBeInTheDocument()
    expect(screen.getByText('Selecciona un rol.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Correo corporativo *'), { target: { value: 'ana@local' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByText('Escribe un correo válido.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: 'a'.repeat(151) } })
    fireEvent.change(screen.getByLabelText('Correo corporativo *'), { target: { value: `${'a'.repeat(250)}@x.co` } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByText('El nombre puede tener hasta 150 caracteres.')).toBeInTheDocument()
    expect(screen.getByText('El correo puede tener hasta 254 caracteres.')).toBeInTheDocument()
    expect(mockedApi.createUser).not.toHaveBeenCalled()
  })

  it('creates the user, closes the drawer, reloads the list and returns focus', async () => {
    await renderLoaded()
    const openButton = screen.getByRole('button', { name: 'Crear usuario' })
    fillForm('  Nueva persona ', ' nueva@infosgroup.com ')
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedApi.createUser).toHaveBeenCalledWith({ fullName: 'Nueva persona', email: 'nueva@infosgroup.com', role: 'guest' })
    expect(screen.getByText(/Se creó la cuenta de Nueva persona/)).toBeInTheDocument()
    await waitFor(() => expect(mockedApi.listUsers).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(openButton).toHaveFocus())
  })

  it('shows every VALIDATION_FAILED error under its field', async () => {
    mockedApi.createUser.mockRejectedValueOnce(problem({
      code: 'VALIDATION_FAILED',
      errors: [
        { field: 'fullName', code: 'TOO_LONG', message: 'El nombre puede tener hasta 150 caracteres.' },
        { field: 'role', code: 'UNKNOWN_VALUE', message: 'Selecciona uno de los cuatro roles.' },
      ],
    }))
    await renderLoaded()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByText('Selecciona uno de los cuatro roles.')).toBeInTheDocument()
    expect(screen.getByText('El nombre puede tener hasta 150 caracteres.')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre completo *')).toHaveAttribute('aria-invalid', 'true')
  })

  it('shows a banner for VALIDATION_FAILED without known fields', async () => {
    mockedApi.createUser.mockRejectedValueOnce(problem({
      code: 'VALIDATION_FAILED', title: 'Datos inválidos', detail: 'Corrige los campos.',
      errors: [{ field: 'other', code: 'X', message: 'x' }],
    }))
    await renderLoaded()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Datos inválidos. Corrige los campos.')
  })

  it('shows EMAIL_TAKEN under the email field', async () => {
    mockedApi.createUser.mockRejectedValueOnce(problem({
      status: 409, code: 'EMAIL_TAKEN', title: 'Correo ya registrado', detail: 'Ya existe un usuario con el correo nueva@infosgroup.com.',
    }))
    await renderLoaded()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByText('Ya existe un usuario con el correo nueva@infosgroup.com.')).toBeInTheDocument()
    expect(screen.getByLabelText('Correo corporativo *')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Correo corporativo *'), { target: { value: 'otra@infosgroup.com' } })
    expect(screen.getByLabelText('Correo corporativo *')).toHaveAttribute('aria-invalid', 'false')
  })

  it.each([
    [403, 'FORBIDDEN', 'Acceso denegado', 'No tienes permiso.'],
    [503, 'IDENTITY_PROVIDER_UNAVAILABLE', 'Servicio no disponible', 'No se pudo enviar el correo.'],
  ])('shows title and detail for %s %s and keeps the form', async (status, code, title, detail) => {
    mockedApi.createUser.mockRejectedValueOnce(problem({ status, code, title, detail }))
    await renderLoaded()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(`${title}. ${detail}`)
    expect(screen.getByLabelText('Nombre completo *')).toHaveValue('Nueva persona')
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeEnabled()
  })

  it('shows a generic error when the request fails without a response', async () => {
    mockedApi.createUser.mockRejectedValueOnce(new TypeError('network'))
    await renderLoaded()
    fillForm()
    fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo crear la cuenta')
  })

  it('closes the drawer with Escape and the close button and returns focus', async () => {
    await renderLoaded()
    const openButton = screen.getByRole('button', { name: 'Crear usuario' })
    fireEvent.click(openButton)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(openButton).toHaveFocus())

    fireEvent.click(openButton)
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(openButton).toHaveFocus())
  })

  it('cycles focus within the drawer with Tab and Shift+Tab', async () => {
    await renderLoaded()
    fireEvent.click(screen.getByRole('button', { name: 'Crear usuario' }))
    const drawer = screen.getByRole('dialog')
    const first = screen.getByRole('button', { name: 'Cerrar' })
    const last = screen.getByRole('button', { name: 'Crear cuenta' })

    last.focus()
    fireEvent.keyDown(drawer, { key: 'Tab' })
    expect(first).toHaveFocus()

    first.focus()
    fireEvent.keyDown(drawer, { key: 'Tab', shiftKey: true })
    expect(last).toHaveFocus()
  })
})

describe('formatLastAccess', () => {
  it('returns "Nunca" for null and "—" for an invalid date', () => {
    expect(formatLastAccess(null)).toBe('Nunca')
    expect(formatLastAccess('no-date')).toBe('—')
    expect(formatLastAccess('2026-11-02T15:04:11Z')).toMatch(/2026/)
  })

  describe('formatCreatedAt', () => {
    it('formats a valid created date and handles invalid values', () => {
      expect(formatCreatedAt('2026-10-20T14:00:00Z')).toMatch(/2026/)
      expect(formatCreatedAt('no-date')).toBe('—')
    })
  })
})
