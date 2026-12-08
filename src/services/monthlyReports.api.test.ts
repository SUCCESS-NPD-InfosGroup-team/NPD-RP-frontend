import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { monthlyReportsApi } from './monthlyReports.api'
import { getMonthlyReportsApi } from './monthlyReports'
import { apiFetch } from './api'
import { read } from './projects.api'

vi.mock('./api', () => ({
  apiFetch: vi.fn(),
}))

vi.mock('./projects.api', () => ({
  read: vi.fn(),
}))

describe('monthlyReportsApi & getMonthlyReportsApi', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('lists monthly reports with pagination params', async () => {
    const fakeResponse = { ok: true } as Response
    const expected = { items: [], page: 1, size: 12, totalElements: 0, totalPages: 0 }
    vi.mocked(apiFetch).mockResolvedValue(fakeResponse)
    vi.mocked(read).mockResolvedValue(expected)

    const result = await monthlyReportsApi.listReports(1, 12)

    expect(apiFetch).toHaveBeenCalledWith(
      'planner',
      '/api/v1/reports/monthly?page=1&size=12',
      { signal: undefined },
    )
    expect(read).toHaveBeenCalledWith(fakeResponse)
    expect(result).toEqual(expected)
  })

  it('fetches report detail for a given period', async () => {
    const fakeResponse = { ok: true } as Response
    const expected = { period: '2026-11' } as never
    vi.mocked(apiFetch).mockResolvedValue(fakeResponse)
    vi.mocked(read).mockResolvedValue(expected)

    const result = await monthlyReportsApi.getReportDetail('2026-11')

    expect(apiFetch).toHaveBeenCalledWith(
      'planner',
      '/api/v1/reports/monthly/2026-11',
      { signal: undefined },
    )
    expect(result).toEqual(expected)
  })

  it('downloads report file using UTF-8 filename*, plain filename, or fallback', async () => {
    const makeResponse = (disposition: string | null) =>
      ({
        blob: vi.fn().mockResolvedValue(new Blob(['xlsx-content'])),
        headers: {
          get: vi.fn().mockReturnValue(disposition),
        },
      }) as unknown as Response

    vi.mocked(apiFetch).mockResolvedValueOnce(
      makeResponse("attachment; filename*=UTF-8''reporte%20nov%202026.xlsx"),
    )
    const utf8File = await monthlyReportsApi.downloadReportFile('2026-11')
    expect(utf8File.fileName).toBe('reporte nov 2026.xlsx')
    expect(utf8File.blob).toBeInstanceOf(Blob)

    vi.mocked(apiFetch).mockResolvedValueOnce(
      makeResponse('attachment; filename="custom-report.xlsx"'),
    )
    const plainFile = await monthlyReportsApi.downloadReportFile('2026-11')
    expect(plainFile.fileName).toBe('custom-report.xlsx')

    vi.mocked(apiFetch).mockResolvedValueOnce(makeResponse(null))
    const fallbackFile = await monthlyReportsApi.downloadReportFile('2026-11', 'xlsx')
    expect(fallbackFile.fileName).toBe('reporte-mensual-2026-11.xlsx')
  })

  it('returns real api by default and mock api when enabled in DEV', async () => {
    const defaultApi = await getMonthlyReportsApi()
    expect(defaultApi).toBe(monthlyReportsApi)

    vi.stubEnv('DEV', true)
    vi.stubEnv('VITE_USE_MOCK_API', 'true')
    const mockApi = await getMonthlyReportsApi()
    expect(mockApi).toBeDefined()
    expect(typeof mockApi.listReports).toBe('function')
  })
})