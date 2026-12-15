import { useCallback, useEffect, useState } from 'react'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import type { NoticeSetting, NoticeSettingSummary, NoticeType } from '../../services/noticeSettings.types'
import { ApiRequestError } from '../../services/projects.types'
import { NoticeList } from './NoticeList'
import { NoticeEditor } from './NoticeEditor'
import { NoticePreviewPanel } from './NoticePreviewPanel'
import './avisos.css'

function loadError(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 403) {
    return 'No tienes permiso para configurar los avisos. Solo lo hace el administrador de Operaciones.'
  }
  return 'No se pudieron cargar los avisos. Intenta de nuevo.'
}

/** Página «Avisos por correo» (SCRUM-59): la lista de avisos y la configuración del elegido. */
export function NoticeSettings() {
  const [items, setItems] = useState<NoticeSettingSummary[] | null>(null)
  const [selected, setSelected] = useState<NoticeType>('client-contract-end')
  const [loaded, setSetting] = useState<NoticeSetting | null>(null)
  // The notice shown is always the one selected: while the next one loads there is none
  const setting = loaded?.type === selected ? loaded : null
  const [error, setError] = useState<string | null>(null)

  const refreshList = useCallback((signal?: AbortSignal) => {
    noticeSettingsApi
      .list(signal)
      .then((list) => setItems(list.items))
      .catch((reason: unknown) => {
        if (!signal?.aborted) setError(loadError(reason))
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    refreshList(controller.signal)
    return () => controller.abort()
  }, [refreshList])

  useEffect(() => {
    const controller = new AbortController()
    noticeSettingsApi
      .get(selected, controller.signal)
      .then(setSetting)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(loadError(reason))
      })
    return () => controller.abort()
  }, [selected])

  const saved = (next: NoticeSetting) => {
    setSetting(next)
    refreshList()
  }

  if (error) return <p className="avisos-error" role="alert">{error}</p>
  if (!items) return <p className="avisos-loading">Cargando avisos…</p>

  return (
    <div className="avisos-layout">
      <NoticeList items={items} selected={selected} onSelect={setSelected} />
      {setting ? (
        <>
          <NoticeEditor key={setting.lastChange?.at ?? setting.type} setting={setting} onSaved={saved} />
          <NoticePreviewPanel type={setting.type} version={setting.lastChange?.at ?? ''} />
        </>
      ) : (
        <p className="avisos-loading">Cargando aviso…</p>
      )}
    </div>
  )
}
