import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noticeSettingsApi } from './noticeSettings.api'
import { apiFetch } from './api'
import { read } from './projects.api'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))
vi.mock('./projects.api', () => ({ read: vi.fn() }))

describe('noticeSettingsApi', () => {
  const response = { ok: true } as Response

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiFetch).mockResolvedValue(response)
    vi.mocked(read).mockResolvedValue('body')
  })

  it('lists the notices from the notifications module', async () => {
    await expect(noticeSettingsApi.list()).resolves.toBe('body')
    expect(apiFetch).toHaveBeenCalledWith('notifications', '/settings', { signal: undefined })
    expect(read).toHaveBeenCalledWith(response)
  })

  it('reads one notice', async () => {
    const signal = new AbortController().signal
    await noticeSettingsApi.get('probation-end', signal)
    expect(apiFetch).toHaveBeenCalledWith('notifications', '/settings/probation-end', { signal })
  })

  it('saves the days and the exclusion list with PUT', async () => {
    await noticeSettingsApi.save('assignment-end', { sendDays: [30, 15, 7], excludedUserIds: [4] })
    expect(apiFetch).toHaveBeenCalledWith('notifications', '/settings/assignment-end', {
      method: 'PUT',
      body: JSON.stringify({ sendDays: [30, 15, 7], excludedUserIds: [4] }),
    })
  })

  it('reads the preview of a notice', async () => {
    await noticeSettingsApi.preview('client-contract-end')
    expect(apiFetch).toHaveBeenCalledWith('notifications', '/settings/client-contract-end/preview', {
      signal: undefined,
    })
  })
})
