import { Lock } from 'lucide-react'
import type { NoticeRole, NoticeSetting } from '../../services/noticeSettings.types'
import { NOTICE_TEXTS, roleName } from './noticeLabels'

function RoleChip({ role }: Readonly<{ role: NoticeRole | null }>) {
  if (!role) return <>—</>
  return <span className="avisos-chip">Rol {roleName(role.role)} ({role.count})</span>
}

/** «Destinatarios»: remitente y roles fijos, solo lectura (CA-05). */
export function NoticeRecipientsSection({ setting }: Readonly<{ setting: NoticeSetting }>) {
  return (
    <section className="avisos-section" aria-labelledby="avisos-recipients">
      <h2 id="avisos-recipients" className="avisos-section__title">
        Destinatarios
        <span className="avisos-fixed">
          <Lock aria-hidden="true" size={12} /> Fijos
        </span>
      </h2>
      <p className="avisos-section__hint">
        Salen de los roles en Usuarios y roles. Para dejar a alguien sin este aviso, agrégalo a la lista de
        exclusión.
      </p>
      <dl className="avisos-recipients">
        <dt>De</dt>
        <dd>{setting.from}</dd>
        <dt>Para</dt>
        <dd>
          <RoleChip role={setting.to} />
        </dd>
        <dt>Copia (CC)</dt>
        <dd>
          <RoleChip role={setting.cc} />
        </dd>
      </dl>
      <p className="avisos-section__hint">{NOTICE_TEXTS[setting.type].recipientsNote}</p>
    </section>
  )
}
