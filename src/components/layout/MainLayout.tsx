import { useEffect, useState } from 'react'
import type { ComponentType } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../services/api'
import {
  BellIcon,
  ChartIcon,
  EditIcon,
  FolderIcon,
  LogoutIcon,
  PlusIcon,
  PlaneIcon,
  ShieldIcon,
  SunIcon,
  SyncIcon,
} from '../icons'
import {
  canAccessNavigationItem,
  canRegisterResources,
  getNavigationForRole,
} from './roleNavigation'
import type { NavigationItemId } from './roleNavigation'
import type { OperationsStatus } from '../../types'
import { ProjectPickerDrawer } from '../recursos/ProjectPickerDrawer'
import {
  registerNavigationState,
  NPD_LEAD_REGISTER_PATH,
  registerResourcePath,
  type ProjectChoice,
  type RegisterResourceOutletContext,
} from '../recursos/registerProject'
import './MainLayout.css'

interface ExtendedOperationsStatus extends OperationsStatus {
  projectCount?: number
}

interface MainLayoutProps {
  onRegisterResource?: () => void
  onLogout?: () => void | Promise<void>
  unreadNotificationCount?: number
  operationsStatus?: ExtendedOperationsStatus
}

const iconById: Record<NavigationItemId, ComponentType> = {
  resources: PlaneIcon,
  projects: FolderIcon,
  arrivals: PlaneIcon,
  dashboard: ChartIcon,
  vacations: SunIcon,
  users: ShieldIcon,
  notifications: BellIcon,
  audit: ShieldIcon,
  infosweb: SyncIcon,
}

export function MainLayout({
  onRegisterResource,
  onLogout,
  unreadNotificationCount,
  operationsStatus,
}: Readonly<MainLayoutProps>) {
  const { roles, user, logout, logoutInProgress } = useAuth()
  const navigate = useNavigate()
  const [providedLogoutInProgress, setProvidedLogoutInProgress] = useState(false)
  const [registerOpen, setRegisterOpen] = useState(false)
  const navigationItems = getNavigationForRole(roles)
  const handleLogout = onLogout ?? logout
  const isLogoutInProgress = logoutInProgress || providedLogoutInProgress
  const canRegister = canRegisterResources(roles)
  const openRegisterResource = () => (onRegisterResource ? onRegisterResource() : setRegisterOpen(true))
  const outletContext: RegisterResourceOutletContext = { openRegisterResource }

  /** Step 1 done: step 2 is /recursos/nuevo with the chosen project (SCRUM-84, CA-14) */
  function continueRegister(choice: ProjectChoice): void {
    setRegisterOpen(false)
    navigate(registerResourcePath(choice), { state: registerNavigationState(choice) })
  }

  async function handleLogoutClick(): Promise<void> {
    if (isLogoutInProgress) {
      return
    }

    if (onLogout) {
      setProvidedLogoutInProgress(true)
      try {
        await handleLogout()
      } finally {
        setProvidedLogoutInProgress(false)
      }
      return
    }

    await handleLogout()
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        {/* Sin aria-label: el nombre accesible es el texto visible «NPD Planner» (WCAG 2.5.3) */}
        <NavLink className="brand" to="/recursos">
          <span className="brand-mark" aria-hidden="true">IG</span>
          <span>NPD Planner</span>
        </NavLink>
        <nav className="header-navigation" aria-label="Navegación principal">
          <ul className="navigation-list">
            {navigationItems.map(({ id, label, path }) => {
              const Icon = iconById[id]

              return (
                <li key={id}>
                  <NavLink
                    className={({ isActive }) =>
                      `navigation-link${isActive ? ' is-active' : ''}`
                    }
                    to={path}
                  >
                    <Icon aria-hidden="true" />
                    <span>{label}</span>
                    {id === 'infosweb' && (
                      <span className="development-badge">En desarrollo</span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
        <div className="header-actions">
          {/* TODO SCRUM-161: restore global search when resource API search is available. */}
          {canRegister && (
            <button
              className="register-resource"
              type="button"
              onClick={openRegisterResource}
            >
              <PlusIcon />
              <span>Registrar recurso</span>
            </button>
          )}
          {canAccessNavigationItem(roles, 'notifications') && (
            <NavLink
              className="header-icon-button"
              to="/avisos"
              aria-label={getNotificationLabel(unreadNotificationCount)}
            >
              <BellIcon />
              {unreadNotificationCount !== undefined && unreadNotificationCount > 0 && (
                <span className="notification-count" aria-hidden="true">
                  {unreadNotificationCount}
                </span>
              )}
            </NavLink>
          )}
          {user.fullName && (
            <span className="profile-avatar" aria-label={`Perfil de ${user.fullName}`}>
              {getInitials(user.fullName)}
            </span>
          )}
          <button
            className="header-icon-button"
            type="button"
            onClick={() => { void handleLogoutClick() }}
            aria-label="Cerrar sesión"
            disabled={isLogoutInProgress}
          >
            <LogoutIcon />
          </button>
        </div>
      </header>

      <main className="page-content">
        <Outlet context={outletContext} />
      </main>

      {canRegister && (
        <ProjectPickerDrawer
          open={registerOpen}
          canCreateProjects
          onContinue={continueRegister}
          onRegisterNpdLead={() => {
            setRegisterOpen(false)
            navigate(NPD_LEAD_REGISTER_PATH)
          }}
          onClose={() => setRegisterOpen(false)}
        />
      )}

      <OperationsBar status={operationsStatus} />
    </div>
  )
}

function OperationsBar({ status }: Readonly<{ status?: ExtendedOperationsStatus }>) {
  const [fetchedStatus, setFetchedStatus] = useState<Partial<ExtendedOperationsStatus>>({})

  useEffect(() => {
    if (status) return
    let active = true

    const loadStatus = async () => {
      try {
        const res = await apiFetch('planner', '/operations-status')
        if (!res.ok || !active) return
        const raw = (await res.json()) as {
          lastUpdatedAt?: string | null
          lastUpdatedBy?: string | null
          nextNotificationAt?: string | null
          activeResources?: number
          activeProjects?: number
          activeClients?: number
        }
        if (!active) return
        setFetchedStatus({
          lastUpdatedAt: raw.lastUpdatedAt ? new Date(raw.lastUpdatedAt) : undefined,
          lastUpdatedBy: raw.lastUpdatedBy ?? undefined,
          nextNotificationAt: raw.nextNotificationAt ? new Date(raw.nextNotificationAt) : undefined,
          activeResources: raw.activeResources,
          projectCount: raw.activeProjects,
          clientCount: raw.activeClients,
        })
      } catch {
        // Mantiene estado por defecto sin romper la vista
      }
    }

    void loadStatus()
    return () => {
      active = false
    }
  }, [status])

  const effective = status ?? fetchedStatus

  return (
    <footer className="operations-bar" aria-label="Estado de operaciones">
      <span className="operations-status-item">
        <EditIcon />
        <span>Última actualización de datos:</span>{' '}
        <strong>
          {isValidDate(effective.lastUpdatedAt)
            ? formatDateTime(effective.lastUpdatedAt)
            : '—'}
        </strong>{' '}
        <span>por</span>{' '}
        <strong>{effective.lastUpdatedBy?.trim() || '—'}</strong>
      </span>
      <span className="operations-status-item">
      <strong>{effective.activeResources ?? '—'}</strong>{' '}
      <span>recursos activos ·</span>{' '}
      <strong>{effective.projectCount ?? '—'}</strong>{' '}
      <span>proyectos ·</span>{' '}
      <strong>{effective.clientCount ?? '—'}</strong>{' '}
      <span>clientes</span>
    </span>
      <span className="operations-status-item">
        <span>Próximo envío de avisos:</span>{' '}
        <strong>
          {isValidDate(effective.nextNotificationAt)
            ? formatDateTime(effective.nextNotificationAt)
            : '—'}
        </strong>
      </span>
    </footer>
  )
}

function formatDateTime(value: Date): string {
  if (!isValidDate(value)) {
    return '—'
  }

  const datePart = new Intl.DateTimeFormat('es', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(value)
  const timePart = new Intl.DateTimeFormat('es', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(value)

  return `${datePart} · ${timePart}`
}

function isValidDate(value?: Date): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime())
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toLocaleUpperCase('es'))
    .join('')
}

function getNotificationLabel(count?: number): string {
  if (count === undefined) {
    return 'Avisos'
  }

  return count === 1 ? 'Avisos: 1 sin leer' : `Avisos: ${count} sin leer`
}