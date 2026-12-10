import { NavLink, Outlet } from 'react-router-dom'
import './dashboard.css'

export function TableroLayout() {
  return (
    <div className="dashboard-page">
      <header className="dashboard-page__header">
        <h1>Tablero</h1>
        <p>Resumen de recursos activos y su distribución por cliente.</p>
      </header>
      <nav className="dashboard-page__tabs" role="tablist" aria-label="Secciones del Tablero">
        <NavLink
          className={({ isActive }) =>
            `dashboard-page__tab${isActive ? ' dashboard-page__tab--active' : ''}`
          }
          end
          role="tab"
          to="/tablero"
        >
          Resumen
        </NavLink>
        <NavLink
          className={({ isActive }) =>
            `dashboard-page__tab${isActive ? ' dashboard-page__tab--active' : ''}`
          }
          role="tab"
          to="/tablero/reporte-mensual"
        >
          Reporte mensual
        </NavLink>
      </nav>
      <Outlet />
    </div>
  )
}
