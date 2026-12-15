import type { NoticeSettingSummary, NoticeType } from '../../services/noticeSettings.types'

interface NoticeText {
  title: string
  description: string
  /** Etiqueta de cada campo de días, del primer aviso al último */
  dayLabels: string[]
  /** Marca del final de la línea de tiempo */
  endLabel: string
  /** Qué pasa si no queda destinatario (o nota fija de los destinatarios) */
  recipientsNote: string
}

/** Textos fijos de cada aviso, según Figma «09 · Avisos y correos». */
export const NOTICE_TEXTS: Record<NoticeType, NoticeText> = {
  'client-contract-end': {
    title: 'Fin de contrato de cliente',
    description:
      'Dos avisos por cada fecha final de cliente. Si la fecha se extiende, los avisos se reinician para la nueva fecha.',
    dayLabels: ['Primer aviso', 'Segundo aviso'],
    endLabel: 'FIN',
    recipientsNote:
      'Si no queda ningún destinatario de Customer Success, el aviso va a Operaciones marcado «Sin destinatario de Customer Success».',
  },
  'probation-end': {
    title: 'Fin de probatoria',
    description:
      'Un aviso por colaborador antes de que termine su periodo de prueba de 3 meses (día 90 desde la fecha de inicio).',
    dayLabels: ['Aviso'],
    endLabel: 'DÍA 90',
    recipientsNote: 'Los líderes NPD no reciben correos del sistema.',
  },
  'assignment-end': {
    title: 'Fin de asignación',
    description:
      'Un aviso cuando la fecha final de proyecto de un colaborador está cerca, para planear la continuidad del servicio. Se envía un correo por cliente, con todos los recursos que terminan ese día.',
    dayLabels: ['Primer aviso', 'Segundo aviso', 'Tercer aviso'],
    endLabel: 'FIN',
    recipientsNote:
      'Si no queda ningún destinatario de Customer Success, el aviso va a Operaciones marcado «Sin destinatario de Customer Success».',
  },
}

const ROLE_NAMES: Record<string, string> = {
  'customer-success': 'Customer Success',
  'operations-administrator': 'Operations administrator',
  'npd-leader': 'Líder NPD',
  guest: 'Invitado',
}

/** Nombre para mostrar de un rol. */
export function roleName(role: string): string {
  return ROLE_NAMES[role] ?? role
}

/** «30 y 15 días», «15 días», «30, 15 y 7 días». */
export function daysText(days: readonly number[]): string {
  if (days.length <= 1) return `${days[0] ?? 0} días`
  return `${days.slice(0, -1).join(', ')} y ${days.at(-1)} días`
}

const RECIPIENTS: Record<NoticeType, string> = {
  'client-contract-end': 'A Customer Success con copia a Operaciones',
  'probation-end': 'A Operaciones',
  'assignment-end': 'A Customer Success',
}

/** Resumen de la lista: «A Customer Success con copia a Operaciones · 30 y 15 días · 1 excluido». */
export function noticeSummary(notice: NoticeSettingSummary): string {
  const days =
    notice.type === 'probation-end' ? `${daysText(notice.sendDays)} antes del día 90` : daysText(notice.sendDays)
  const parts = [RECIPIENTS[notice.type], days]
  if (notice.excludedCount > 0) {
    parts.push(`${notice.excludedCount} ${notice.excludedCount === 1 ? 'excluido' : 'excluidos'}`)
  }
  return parts.join(' · ')
}

/** Fecha corta de la tabla de exclusión: 02/12/2026. */
export function shortDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-CO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'America/Bogota',
  })
}
