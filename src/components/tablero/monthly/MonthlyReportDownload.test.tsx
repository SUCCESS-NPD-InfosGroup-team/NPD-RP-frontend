import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { monthlyReportsMock } from '../../../services/mocks/monthlyReports.mock'
import type { MonthlyReportsApi } from '../../../services/monthlyReports'
import { ApiRequestError } from '../../../services/projects.types'
import { MonthlyReport } from './MonthlyReport'

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

const api = vi.hoisted(() => ({ current: null as MonthlyReportsApi | null }))
const saveAs = vi.hoisted(() => vi.fn())

vi.mock('../../../services/monthlyReports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/monthlyReports')>()),
  getMonthlyReportsApi: vi.fn(async () => api.current),
}))
vi.mock('file-saver', () => ({ saveAs }))
vi.mock('./monthlyReportChartImage', () => ({
  drawChartImage: vi.fn(() => ({
    png: Uint8Array.from(atob(PNG_BASE64), (char) => char.charCodeAt(0)),
    dataUrl: `data:image/png;base64,${PNG_BASE64}`,
    width: 900,
    height: 300,
  })),
}))

function useApi(overrides: Partial<MonthlyReportsApi> = {}) {
  const recordDownload = vi.fn(async () => undefined)
  api.current = { ...monthlyReportsMock, recordDownload, ...overrides }
  return api.current
}

describe('MonthlyReportDownload', () => {
  // Carga una sola vez las librerías pesadas que el reporte importa bajo demanda,
  // para que ningún test pague ese costo dentro de su espera.
  beforeAll(async () => {
    await Promise.all([import('xlsx'), import('jspdf'), import('../../../utils/xlsxImage')])
  }, 60_000)

  beforeEach(() => saveAs.mockReset())
  beforeEach(() => saveAs.mockReset())

  it('offers the generated month in Excel and PDF, and records each download (CA-01, CA-03)', async () => {
    const user = userEvent.setup()
    const { recordDownload } = useApi()
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.click(screen.getByRole('button', { name: 'Descargar Excel' }))
    await waitFor(() => expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), 'reporte-mensual_2026-09.xlsx'))
    expect(recordDownload).toHaveBeenCalledWith('2026-09', 'XLSX')
    expect(await screen.findByRole('button', { name: 'Descargar PDF' })).toBeEnabled()

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))
    await waitFor(() => expect(saveAs).toHaveBeenLastCalledWith(expect.any(Blob), 'reporte-mensual_2026-09.pdf'))
    expect(recordDownload).toHaveBeenLastCalledWith('2026-09', 'PDF')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('has nothing to download for a month not generated', async () => {
    const user = userEvent.setup()
    useApi()
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Mes' }), '2026-10')

    expect(await screen.findByText('El reporte de octubre aún no está disponible')).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Descargar el reporte' })).not.toBeInTheDocument()
  })

  it('shows that it is preparing the file and blocks a second download meanwhile', async () => {
    const user = userEvent.setup()
    let finish: () => void = () => undefined
    useApi({ recordDownload: vi.fn(() => new Promise<void>((resolve) => { finish = resolve })) })
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))

    expect(await screen.findByRole('button', { name: 'Preparando PDF…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Descargar Excel' })).toBeDisabled()
    finish()
    expect(await screen.findByRole('button', { name: 'Descargar PDF' })).toBeEnabled()
    await waitFor(() => expect(saveAs).toHaveBeenCalledTimes(1))
  })

  it('hands over no file when the download cannot be recorded', async () => {
    const user = userEvent.setup()
    useApi({ recordDownload: vi.fn().mockRejectedValue(new Error('down')) })
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.click(screen.getByRole('button', { name: 'Descargar Excel' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo descargar el reporte. Inténtalo de nuevo.')
    expect(saveAs).not.toHaveBeenCalled()
  })

  it('tells another role it cannot download the report', async () => {
    const user = userEvent.setup()
    const forbidden = new ApiRequestError({ status: 403, code: 'FORBIDDEN', detail: 'x' })
    useApi({ recordDownload: vi.fn().mockRejectedValue(forbidden) })
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Solo lo descarga el administrador de Operaciones.')
    expect(saveAs).not.toHaveBeenCalled()
  })
})
