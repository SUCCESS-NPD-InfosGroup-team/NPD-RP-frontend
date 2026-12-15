import type { NoticeSetting, NoticeSettingSummary } from '../../services/noticeSettings.types'

export const SUMMARIES: NoticeSettingSummary[] = [
  { type: 'client-contract-end', sendDays: [30, 15], excludedCount: 1 },
  { type: 'probation-end', sendDays: [15], excludedCount: 0 },
  { type: 'assignment-end', sendDays: [30, 15, 7], excludedCount: 2 },
]

export const CONTRACT: NoticeSetting = {
  type: 'client-contract-end',
  sendDays: [30, 15],
  resendEveryDays: null,
  from: 'noreply@npd-planner.com',
  to: { role: 'customer-success', count: 4 },
  cc: { role: 'operations-administrator', count: 2 },
  recipients: [
    { userId: 1, fullName: 'Kathya Mora', email: 'kathya@example.com', role: 'customer-success' },
    { userId: 2, fullName: 'Natalia Rivera', email: 'natalia@example.com', role: 'customer-success' },
  ],
  exclusions: [
    {
      userId: 1,
      fullName: 'Kathya Mora',
      email: 'kathya@example.com',
      role: 'customer-success',
      excludedBy: 'Juan Vela',
      excludedAt: '2026-12-02T15:00:00Z',
    },
  ],
  lastChange: { by: 'Juan Vela', at: '2026-12-02T15:00:00Z' },
}

export const PROBATION: NoticeSetting = {
  ...CONTRACT,
  type: 'probation-end',
  sendDays: [15],
  resendEveryDays: 7,
  to: { role: 'operations-administrator', count: 2 },
  cc: null,
  exclusions: [],
  lastChange: null,
}
