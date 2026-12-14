import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './context/AuthContext'
import {
  NAVIGATION_ITEMS,
} from './components/layout/roleNavigation'
import {
  EditResourceRoute,
  RegisterNpdLeadRoute,
  RegisterResourceRoute,
  RoleGuard,
} from './components/layout/AccessGuard'
import { MainLayout } from './components/layout/MainLayout'
import type { OperationsStatus } from './types'
import { ResourcesPage } from './pages/Recursos/ResourcesPage'
import { ArribosProximosPage } from './pages/ArribosProximos/ArribosProximosPage'
import { ProjectsPage } from './pages/Proyectos/ProyectosPage'
import { ProjectDetailPage } from './pages/Proyectos/ProjectDetailPage'
import { UsuariosPage } from './pages/Usuarios/UsuariosPage'
import { AuditoriaPage } from './pages/Auditoria/AuditoriaPage'
import { AvisosPage } from './pages/Avisos/AvisosPage'
import { CollaboratorTimelinePage } from './pages/Recursos/CollaboratorTimelinePage'
import { ReporteMensualPage } from './pages/Tablero/ReporteMensualPage'
import { TableroLayout } from './components/tablero/TableroLayout'
import { TableroPage } from './pages/Tablero/TableroPage'

export interface AppProps {
  onRegisterResource?: () => void
  onLogout?: () => void | Promise<void>
  unreadNotificationCount?: number
  operationsStatus?: OperationsStatus
}

interface ScreenProps {
  roles: readonly string[]
  item: (typeof NAVIGATION_ITEMS)[number]
}

function Screen({ roles, item }: Readonly<ScreenProps>) {
  let page: ReactNode
  if (item.id === 'resources') {
    page = <ResourcesPage />
  } else if (item.id === 'projects') {
    page = <ProjectsPage />
  } else if (item.id === 'arrivals') {
    page = <ArribosProximosPage />
  } else if (item.id === 'users') {
    page = <UsuariosPage />
  } else if (item.id === 'audit') {
    page = <AuditoriaPage />
  } else if (item.id === 'notifications') {
    page = <AvisosPage />
  } else {
    page = (
      <section className="screen">
        <h1 className="page-heading">{item.label}</h1>
      </section>
    )
  }

  return <RoleGuard role={roles} screen={item.screen}>{page}</RoleGuard>
}

export default function App({
  onRegisterResource,
  onLogout,
  unreadNotificationCount,
  operationsStatus,
}: Readonly<AppProps>) {
  const { roles, isAuthenticated } = useAuth()

  if (!isAuthenticated) {
    return null
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <MainLayout
              onRegisterResource={onRegisterResource}
              onLogout={onLogout}
              unreadNotificationCount={unreadNotificationCount}
              operationsStatus={operationsStatus}
            />
          }
        >
          <Route index element={<Navigate to="/recursos" replace />} />
          {NAVIGATION_ITEMS.filter((item) => item.id !== 'dashboard').map((item) => (
            <Route
              key={item.id}
              path={item.path.slice(1)}
              element={<Screen roles={roles} item={item} />}
            />
          ))}
          <Route
            path="tablero"
            element={
              <RoleGuard role={roles} screen="dashboard">
                <TableroLayout />
              </RoleGuard>
            }
          >
            <Route index element={<TableroPage />} />
            <Route path="reporte-mensual" element={<ReporteMensualPage />} />
          </Route>
          <Route
            path="proyectos/:projectId"
            element={
              <RoleGuard role={roles} screen="projects">
                <ProjectDetailPage />
              </RoleGuard>
            }
          />
          <Route
            path="auditoria/:resourceId"
            element={
              <RoleGuard role={roles} screen="audit">
                <AuditoriaPage />
              </RoleGuard>
            }
          />
          <Route
            path="recursos/:resourceId/historial"
            element={
              <RoleGuard role={roles} screen="collaborator-history">
                <CollaboratorTimelinePage />
              </RoleGuard>
            }
          />
          <Route path="recursos/nuevo" element={<RegisterResourceRoute roles={roles} />} />
          <Route path="recursos/nuevo/lider-npd" element={<RegisterNpdLeadRoute roles={roles} />} />
          <Route path="recursos/:resourceId/editar" element={<EditResourceRoute roles={roles} />} />
          <Route
            path="vacaciones"
            element={<RoleGuard role={roles} screen="vacations"><section className="screen" /></RoleGuard>}
          />
          <Route
            path="infosweb"
            element={<RoleGuard role={roles} screen="infosweb"><section className="screen" /></RoleGuard>}
          />
          <Route
            path="*"
            element={
              <section className="no-access">
                <h1>Pantalla no encontrada</h1>
                <p>La dirección solicitada no corresponde a una pantalla disponible.</p>
              </section>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}