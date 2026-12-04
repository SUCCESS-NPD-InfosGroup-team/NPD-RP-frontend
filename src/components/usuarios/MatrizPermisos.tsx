import { Fragment } from 'react'
import { NoAccess } from '../layout/AccessGuard'
import { useAuth } from '../../context/AuthContext'
import permissionNoIcon from '../../assets/permissions/icon-no.svg'
import permissionYesIcon from '../../assets/permissions/icon-si.svg'
import {
  canView,
  PERMISSION_MATRIX,
  PERMISSION_ROLES,
  type AccessLevel,
} from '../../config/permissionMatrix'
import './MatrizPermisos.css'

const ACCESS_LABELS: Record<AccessLevel, string> = {
  completo: 'Completo',
  'solo-lectura': 'Solo lectura',
  'sin-acceso': 'Sin acceso',
}

const ROLE_LABELS = {
  'operations-administrator': 'Operations administrator',
  'customer-success': 'Sales / Customer Success',
  guest: 'Guest',
} as const

export function MatrizPermisos() {
  const { roles } = useAuth()
  if (!canView(roles, 'users')) return <NoAccess />

  return (
    <section className="permission-matrix" aria-labelledby="permission-matrix-heading">
      <header className="permission-matrix__heading">
        <h2 id="permission-matrix-heading">Matriz de permisos</h2>
        <p>Fija para el MVP. Agrupada por pantalla. Se aplica en pantallas, API, exportaciones y correos.</p>
      </header>
      <div className="permission-matrix__legend" aria-label="Leyenda de niveles de acceso">
        <LegendItem level="completo" explanation="ve y modifica" />
        <LegendItem level="solo-lectura" explanation="ve y exporta" />
        <LegendItem level="sin-acceso" explanation="la pantalla no aparece en su menú" />
      </div>
      <div className="permission-matrix__table-wrap">
        <table className="permission-matrix__table">
          <caption className="permission-matrix__sr-only">Matriz de permisos por pantalla y acciones</caption>
          <colgroup>
            <col className="permission-matrix__screen-column" />
            {PERMISSION_ROLES.map((role) => (
              <col className="permission-matrix__role-column" key={role} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Pantalla y acciones</th>
              {PERMISSION_ROLES.map((role) => (
                <th scope="col" key={role}>{ROLE_LABELS[role]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_MATRIX.map((screen) => (
              <Fragment key={screen.id}>
                <tr className="permission-matrix__screen-row">
                  <th scope="row">
                    <span className="permission-matrix__screen-title">{screen.title}</span>
                    <span className="permission-matrix__screen-subtitle">{screen.subtitle}</span>
                  </th>
                  {PERMISSION_ROLES.map((role) => (
                    <td key={role}>
                      <AccessBadge level={screen.access[role]} />
                    </td>
                  ))}
                </tr>
                {'actions' in screen && screen.actions.map((action) => (
                  <tr className="permission-matrix__action-row" key={action.id}>
                    <th scope="row">{action.title}</th>
                    {PERMISSION_ROLES.map((role) => (
                      <td key={role}>
                        <ActionIndicator allowed={action.allowed[role]} />
                      </td>
                    ))}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function LegendItem({
  level,
  explanation,
}: Readonly<{ level: AccessLevel; explanation: string }>) {
  return (
    <span className="permission-matrix__legend-item">
      <AccessBadge level={level} />
      <span>{explanation}</span>
    </span>
  )
}

function AccessBadge({ level }: Readonly<{ level: AccessLevel }>) {
  return (
    <span className={`permission-matrix__badge permission-matrix__badge--${level}`}>
      {ACCESS_LABELS[level]}
    </span>
  )
}

function ActionIndicator({ allowed }: Readonly<{ allowed: boolean }>) {
  return (
    <span
      className={`permission-matrix__action-indicator${allowed ? ' is-allowed' : ' is-denied'}`}
      role="img"
      aria-label={allowed ? 'Sí' : 'No'}
    >
      <img src={allowed ? permissionYesIcon : permissionNoIcon} alt="" />
    </span>
  )
}
