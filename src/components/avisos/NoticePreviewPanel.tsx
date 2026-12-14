import { useEffect, useState } from 'react'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import type { NoticePreview, NoticePreviewRecipient, NoticeType } from '../../services/noticeSettings.types'

interface NoticePreviewPanelProps {
  type: NoticeType
  /** Cambia cuando se guarda el aviso, para volver a pedir la vista previa */
  version: string
}

function Recipients({ people }: Readonly<{ people: readonly NoticePreviewRecipient[] }>) {
  if (people.length === 0) return <>—</>
  return (
    <ul className="avisos-preview__people">
      {people.map((person) => (
        <li key={person.email}>
          {person.excluded ? (
            <s title="Excluida de este aviso">{person.fullName}</s>
          ) : (
            person.fullName
          )}
        </li>
      ))}
    </ul>
  )
}

/** «Vista previa»: el correo con datos reales y sus destinatarios, los excluidos tachados (CA-06). */
export function NoticePreviewPanel({ type, version }: Readonly<NoticePreviewPanelProps>) {
  const [result, setResult] = useState<{ key: string; preview: NoticePreview | null } | null>(null)
  const key = `${type}#${version}`

  useEffect(() => {
    const controller = new AbortController()
    noticeSettingsApi
      .preview(type, controller.signal)
      .then((preview) => setResult({ key, preview }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, preview: null })
      })
    return () => controller.abort()
  }, [type, key])

  const current = result?.key === key ? result : null
  let body
  if (!current) {
    body = <p className="avisos-loading">Cargando vista previa…</p>
  } else if (!current.preview) {
    body = <p className="avisos-field-error">No se pudo cargar la vista previa.</p>
  } else {
    const { preview } = current
    body = (
      <>
        <dl className="avisos-preview__head">
          <dt>Para</dt>
          <dd><Recipients people={preview.to} /></dd>
          <dt>CC</dt>
          <dd><Recipients people={preview.cc} /></dd>
          <dt>Asunto</dt>
          <dd>{preview.subject ?? '—'}</dd>
        </dl>
        {preview.available && preview.html ? (
          <iframe className="avisos-preview__mail" title="Correo de ejemplo" sandbox="" srcDoc={preview.html} />
        ) : (
          <p className="avisos-empty">Nada de este aviso termina en el próximo año: no hay un correo de ejemplo.</p>
        )}
      </>
    )
  }

  return (
    <aside className="avisos-preview" aria-labelledby="avisos-preview-title">
      <h2 id="avisos-preview-title" className="avisos-section__title">
        Vista previa <span className="avisos-fixed">Contenido fijo</span>
      </h2>
      <p className="avisos-section__hint">El caso real más próximo, como se enviaría el día del primer aviso.</p>
      {body}
    </aside>
  )
}
