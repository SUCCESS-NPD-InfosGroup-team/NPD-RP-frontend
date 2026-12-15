/** Avisos configurables de HE-04 (SCRUM-59), por su nombre en la API. */
export type NoticeType = 'client-contract-end' | 'probation-end' | 'assignment-end'

export interface NoticeSettingSummary {
  type: NoticeType
  /** Días antes de la fecha final de cada aviso, del primero al último */
  sendDays: number[]
  excludedCount: number
}

export interface NoticeSettingList {
  items: NoticeSettingSummary[]
}

export interface NoticeRole {
  /** Código del rol: customer-success u operations-administrator */
  role: string
  /** Usuarios ACTIVE con el rol, antes de la lista de exclusión */
  count: number
}

export interface NoticeUser {
  userId: number
  fullName: string
  email: string
  role: string
}

export interface NoticeExclusion extends NoticeUser {
  excludedBy: string
  excludedAt: string
}

export interface NoticeSetting {
  type: NoticeType
  sendDays: number[]
  /** Solo en fin de probatoria: cada cuántos días se reenvía mientras no haya evaluación */
  resendEveryDays: number | null
  from: string
  to: NoticeRole
  cc: NoticeRole | null
  /** Usuarios ACTIVE de los roles del aviso: entre ellos se busca a quién excluir */
  recipients: NoticeUser[]
  exclusions: NoticeExclusion[]
  lastChange: { by: string; at: string } | null
}

export interface NoticeSettingUpdate {
  sendDays: number[]
  excludedUserIds: number[]
}

export interface NoticePreviewRecipient {
  fullName: string
  email: string
  excluded: boolean
}

export interface NoticePreview {
  /** false si nada de este aviso termina en el próximo año */
  available: boolean
  subject: string | null
  to: NoticePreviewRecipient[]
  cc: NoticePreviewRecipient[]
  html: string | null
}
