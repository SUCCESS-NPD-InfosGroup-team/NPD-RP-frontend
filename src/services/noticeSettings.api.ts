import { apiFetch } from './api'
import { read } from './projects.api'
import type {
  NoticePreview,
  NoticeSetting,
  NoticeSettingList,
  NoticeSettingUpdate,
  NoticeType,
} from './noticeSettings.types'

/** Rutas del módulo `notifications`: /api/v1/notifications/settings… (SCRUM-59) */
const notice = (type: NoticeType) => `/settings/${encodeURIComponent(type)}`

export const noticeSettingsApi = {
  /** Los tres avisos con sus días y cuántas personas excluye cada uno. */
  async list(signal?: AbortSignal): Promise<NoticeSettingList> {
    return read(await apiFetch('notifications', '/settings', { signal }))
  },

  /** Un aviso: días, remitente y destinatarios fijos, lista de exclusión y último cambio. */
  async get(type: NoticeType, signal?: AbortSignal): Promise<NoticeSetting> {
    return read(await apiFetch('notifications', notice(type), { signal }))
  },

  /** Guarda los días y la lista de exclusión; responde el aviso guardado o 400 con los campos inválidos. */
  async save(type: NoticeType, update: NoticeSettingUpdate): Promise<NoticeSetting> {
    return read(await apiFetch('notifications', notice(type), { method: 'PUT', body: JSON.stringify(update) }))
  },

  /** El correo que se enviaría con datos reales, con los destinatarios y los excluidos marcados. */
  async preview(type: NoticeType, signal?: AbortSignal): Promise<NoticePreview> {
    return read(await apiFetch('notifications', `${notice(type)}/preview`, { signal }))
  },
}

export type NoticeSettingsApi = typeof noticeSettingsApi
