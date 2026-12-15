import type { NoticeExclusion } from '../../services/noticeSettings.types'
import { roleName, shortDate } from './noticeLabels'

interface ExclusionTableProps {
  exclusions: readonly NoticeExclusion[]
  /** Sin ella la tabla es de solo lectura */
  onRemove?: (userId: number) => void
}

/** Personas en la lista de exclusión de un aviso. */
export function ExclusionTable({ exclusions, onRemove }: Readonly<ExclusionTableProps>) {
  if (exclusions.length === 0) {
    return <p className="avisos-empty">Nadie está excluido. Todos los destinatarios reciben este aviso.</p>
  }
  return (
    <table className="avisos-table">
      <thead>
        <tr>
          <th scope="col">Persona</th>
          <th scope="col">Rol</th>
          <th scope="col">Excluida por</th>
          {onRemove && <th scope="col"><span className="avisos-visually-hidden">Acciones</span></th>}
        </tr>
      </thead>
      <tbody>
        {exclusions.map((exclusion) => (
          <tr key={exclusion.userId}>
            <td>
              <strong>{exclusion.fullName}</strong>
              <small>{exclusion.email}</small>
            </td>
            <td>{roleName(exclusion.role)}</td>
            <td>
              {exclusion.excludedBy}
              <small>{exclusion.excludedAt ? shortDate(exclusion.excludedAt) : 'Sin guardar'}</small>
            </td>
            {onRemove && (
              <td>
                <button
                  type="button"
                  className="avisos-link"
                  aria-label={`Quitar a ${exclusion.fullName} de la lista de exclusión`}
                  onClick={() => onRemove(exclusion.userId)}
                >
                  × Quitar
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
