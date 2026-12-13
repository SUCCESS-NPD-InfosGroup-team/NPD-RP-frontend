import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { monthlyReportsApi } from './monthlyReports.api'
import { getMonthlyReportsApi } from './monthlyReports'
import { apiFetch } from './api'
import { read } from './projects.api'

vi.mock('./api', () => ({ apiFetch: vi.fn() }))
vi.mock('./projects.api', () => ({ read: vi.fn() }))

describe('monthlyReportsApi', () => {
  const response = { ok: true } as Response

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(apiFetch).mockResolvedValue(response)
    vi.mocked(read).mockResolvedValue('body')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('lists the months from the reports module', async () => {
    await expect(monthlyReportsApi.listReports(1, 12)).resolves.toBe('body')
    expect(apiFetch).toHaveBeenCalledWith('reports', '/monthly?page=1&size=12', { signal: undefined })
    expect(read).toHaveBeenCalledWith(response)
  })

  it('reads the detail of a month', async () => {
    const signal = new AbortController().signal
    await monthlyReportsApi.getReportDetail('2026-09', signal)
    expect(apiFetch).toHaveBeenCalledWith('reports', '/monthly/2026-09', { signal })
  })

  it('pages the movements of a month, 25 by default', async () => {
    await monthlyReportsApi.listMovements('2026-09')
    expect(apiFetch).toHaveBeenCalledWith('reports', '/monthly/2026-09/movements?page=0&size=25', { signal: undefined })
  })

  it('records a download of a month in the audit log (HU-03 CA-03)', async () => {
    vi.mocked(apiFetch).mockResolvedValue({ ok: true, status: 204 } as Response)
    await expect(monthlyReportsApi.recordDownload('2026-09', 'PDF')).resolves.toBeUndefined()
    expect(apiFetch).toHaveBeenCalledWith('reports', '/monthly/2026-09/downloads', {
      method: 'POST',
      body: JSON.stringify({ format: 'PDF' }),
    })
    expect(read).not.toHaveBeenCalled()
  })

  it('turns a refused download record into the API error', async () => {
    const refused = { ok: false, status: 404 } as Response
    vi.mocked(apiFetch).mockResolvedValue(refused)
    vi.mocked(read).mockRejectedValue(new Error('NOT_FOUND'))
    await expect(monthlyReportsApi.recordDownload('2026-08', 'XLSX')).rejects.toThrow('NOT_FOUND')
    expect(read).toHaveBeenCalledWith(refused)
  })

  it('uses the mock only in dev with VITE_USE_MOCK_API', async () => {
    expect(await getMonthlyReportsApi()).toBe(monthlyReportsApi)
    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_USE_MOCK_API', 'true')
    const { monthlyReportsMock } = await import('./mocks/monthlyReports.mock')
    expect(await getMonthlyReportsApi()).toBe(monthlyReportsMock)
  })
})
