import type { NoticeSettingSummary, NoticeType } from '../../services/noticeSettings.types'
import { NOTICE_TEXTS, noticeSummary } from './noticeLabels'

interface NoticeListProps {
  items: readonly NoticeSettingSummary[]
  selected: NoticeType
  onSelect: (type: NoticeType) => void
}

/** Los tres avisos, a la izquierda de la página («Tipos de aviso»). */
export function NoticeList({ items, selected, onSelect }: Readonly<NoticeListProps>) {
  return (
    <nav className="avisos-list" aria-label="Tipos de aviso">
      {items.map((item) => (
        <button
          key={item.type}
          type="button"
          className={`avisos-list__item${item.type === selected ? ' is-selected' : ''}`}
          aria-current={item.type === selected ? 'true' : undefined}
          onClick={() => onSelect(item.type)}
        >
          <span className="avisos-list__head">
            <strong>{NOTICE_TEXTS[item.type].title}</strong>
            <span className="avisos-badge">Activo</span>
          </span>
          <span className="avisos-list__summary">{noticeSummary(item)}</span>
        </button>
      ))}
    </nav>
  )
}
