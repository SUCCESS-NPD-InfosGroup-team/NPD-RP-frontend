import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { monthlyReportsMock } from '../../../services/mocks/monthlyReports.mock'
import type { MonthlyReportsApi } from '../../../services/monthlyReports'
import { ApiRequestError } from '../../../services/projects.types'
import { MonthlyReport } from './MonthlyReport'

const api = vi.hoisted(() => ({ current: null as MonthlyReportsApi | null }))

vi.mock('../../../services/monthlyReports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../services/monthlyReports')>()),
  getMonthlyReportsApi: vi.fn(async () => api.current),
}))

function useApi(overrides: Partial<MonthlyReportsApi> = {}) {
  api.current = { ...monthlyReportsMock, ...overrides }
}

describe('MonthlyReport', () => {
  beforeEach(() => useApi())

  it('opens the latest generated month with its figures, chart and movements (CA-01, CA-05)', async () => {
    render(<MonthlyReport />)

    expect(await screen.findByText('Generado el 01 oct 2026, 06:00')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Mes' })).toHaveValue('2026-09')
    expect(screen.getByText('161')).toBeInTheDocument()
    expect(screen.getByText('no estaban en el reporte de agosto')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Septiembre 2026: 3 altas, 3 bajas/ })).toBeInTheDocument()
    expect(screen.getByText('Últimos 12 meses · septiembre resaltado')).toBeInTheDocument()

    const table = await screen.findByRole('table')
    expect(within(table).getAllByRole('row')).toHaveLength(7)
    expect(within(table).getByText('Martín Solano #902')).toBeInTheDocument()
    expect(within(table).getByText('Estado Baja · Renuncia voluntaria')).toBeInTheDocument()
    expect(within(table).getByText('TIGO · Tigo')).toBeInTheDocument()
    expect(screen.getByText('6 registros')).toBeInTheDocument()
  })

  it('shows when a month will be generated, without an empty chart (CA-02)', async () => {
    const user = userEvent.setup()
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Mes' }), '2026-10')

    expect(await screen.findByText('El reporte de octubre aún no está disponible')).toBeInTheDocument()
    expect(screen.getByText(/Se genera solo el 01 nov 2026 a las 06:00/)).toBeInTheDocument()
    expect(screen.getByText('Aún no generado')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows a failed month and its next retry (CA-02)', async () => {
    const user = userEvent.setup()
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Mes' }), '2026-08')

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo generar el reporte de agostoSe reintenta automáticamente cada hora. Próximo intento: 07 oct 2026, 10:00.',
    )
    expect(screen.getByText('Falló la generación')).toBeInTheDocument()
  })

  it('explains the first report and a month without movements', async () => {
    const user = userEvent.setup()
    render(<MonthlyReport />)
    await screen.findByText('161')

    await user.selectOptions(screen.getByRole('combobox', { name: 'Mes' }), '2026-07')

    expect(await screen.findByText('primer reporte: sin mes anterior para comparar')).toBeInTheDocument()
    expect(await screen.findByText('No hubo altas ni bajas en julio.')).toBeInTheDocument()
  })

  it('pages the movements 25 at a time', async () => {
    const user = userEvent.setup()
    const listMovements = vi.fn(async (_period: string, page = 0) => ({
      items: [{
        date: '2026-09-07', type: 'HIRE' as const, reason: { code: 'NEW_IN_REPORT' as const, label: 'Nuevo en el reporte' },
        employee: { id: page, employeeNumber: String(page), name: `Persona ${page}` }, client: null, project: null, npdLead: null,
      }],
      page: { number: page, size: 25, totalElements: 30, totalPages: 2 },
    }))
    useApi({ listMovements })
    render(<MonthlyReport />)

    expect(await screen.findByText('Persona 0 #0')).toBeInTheDocument()
    expect(screen.getByText('Sin proyecto')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Páginas de movimientos' })).toHaveTextContent('1–25 de 30')
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Página siguiente' }))

    expect(await screen.findByText('Persona 1 #1')).toBeInTheDocument()
    expect(listMovements).toHaveBeenLastCalledWith('2026-09', 1, 25, expect.any(AbortSignal))
    expect(screen.getByRole('navigation', { name: 'Páginas de movimientos' })).toHaveTextContent('26–30 de 30')
  })

  it('tells another role it cannot see the report (CA-03) and retries other errors', async () => {
    const forbidden = new ApiRequestError({ status: 403, code: 'FORBIDDEN', detail: 'x' })
    useApi({ listReports: vi.fn().mockRejectedValue(forbidden) })
    const { unmount } = render(<MonthlyReport />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Solo lo ve el administrador de Operaciones.')
    unmount()

    const user = userEvent.setup()
    const listReports = vi.fn()
      .mockRejectedValueOnce(new Error('down'))
      .mockImplementation(monthlyReportsMock.listReports)
    useApi({ listReports })
    render(<MonthlyReport />)
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los meses del reporte mensual.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('161')).toBeInTheDocument()
  })

  it('shows detail and movement errors, and a selector without months', async () => {
    useApi({
      getReportDetail: vi.fn().mockRejectedValue(new Error('down')),
    })
    const { unmount } = render(<MonthlyReport />)
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar el reporte del mes.')
    unmount()

    useApi({ listMovements: vi.fn().mockRejectedValue(new Error('down')) })
    const second = render(<MonthlyReport />)
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los movimientos del mes.')
    second.unmount()

    useApi({ listReports: vi.fn().mockResolvedValue({ items: [], page: { number: 0, size: 100, totalElements: 0, totalPages: 0 } }) })
    render(<MonthlyReport />)
    expect(await screen.findByText('Aún no hay meses en el reporte mensual.')).toBeInTheDocument()
  })
})
