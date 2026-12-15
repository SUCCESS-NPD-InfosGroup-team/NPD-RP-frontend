import type { NoticeExclusion, NoticeSetting } from '../../services/noticeSettings.types'
import { ApiRequestError } from '../../services/projects.types'

/** Lo que se edita de un aviso: los días tal como se escriben y la lista de exclusión. */
export interface NoticeDraft {
  days: string[]
  exclusions: NoticeExclusion[]
}

/** Mensaje de un campo, por su nombre en la API: `sendDays[0]`, `sendDays`, `excludedUserIds`. */
export type FieldErrors = Record<string, string>

export const INVALID_DAY = 'Debe ser un número entero mayor que 0.'

export function draftOf(setting: NoticeSetting): NoticeDraft {
  return { days: setting.sendDays.map(String), exclusions: setting.exclusions }
}

/** Un día válido es un entero mayor que 0 (CA-07); el resto de reglas las revisa la API al guardar. */
export function parseDay(value: string): number | null {
  const text = value.trim()
  if (!/^\d+$/.test(text)) return null
  const day = Number(text)
  return day > 0 ? day : null
}

/** Errores de los días que se ven antes de guardar. */
export function dayErrors(draft: NoticeDraft): FieldErrors {
  const errors: FieldErrors = {}
  draft.days.forEach((day, index) => {
    if (parseDay(day) === null) errors[`sendDays[${index}]`] = INVALID_DAY
  })
  return errors
}

export function isDirty(draft: NoticeDraft, setting: NoticeSetting): boolean {
  const days = draft.days.map((day) => day.trim()).join(',')
  const excluded = draft.exclusions.map((exclusion) => exclusion.userId).join(',')
  return days !== setting.sendDays.join(',') || excluded !== setting.exclusions.map((e) => e.userId).join(',')
}

/** Los errores de campo de un 400 de la API; vacío si el error es otro. */
export function apiFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiRequestError) || error.status !== 400 || !error.errors) return {}
  return Object.fromEntries(error.errors.map((problem) => [problem.field, problem.message]))
}
