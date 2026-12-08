import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReporteMensualPage } from './ReporteMensualPage'

const saveAsMock = vi.fn()
vi.mock('file-saver', () => ({
  saveAs: (...args: unknown[]) => saveAsMock(...args),
}))

vi.mock('../../services/monthlyReports', async () => {
  const actual = await vi.importActual<typeof import('../../services/monthlyReports')>(
    '../../services/monthlyReports',
  )
  const { monthlyReportsMock } = await import('../../services/mocks/monthlyReports.mock')
  return {
    ...actual,
    getMonthlyReportsApi: vi.fn().mockResolvedValue(monthlyReportsMock),
  }
})

describe('ReporteMensualPage', () => {
  it('muestra la lista de reportes, el detalle y permite descargar el Excel', async () => {
    render(<ReporteMensualPage />)

    expect(await screen.findByText(/Noviembre 2026 \(2026-11\)/i)).toBeInTheDocument()
    expect(await screen.findByText('Laura Arango Morales')).toBeInTheDocument()
    expect(screen.getByText('Daniela Lozano Peña')).toBeInTheDocument()
    expect(screen.getByText('Quitado del proyecto')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Descargar reporte-mensual-2026-11\.xlsx/i }))

    await waitFor(() => {
      expect(saveAsMock).toHaveBeenCalledTimes(1)
    })
    expect(saveAsMock.mock.calls[0][1]).toBe('reporte-mensual-2026-11.xlsx')
  })

  it('muestra mensaje cuando el mes no tiene movimientos y alerta si falló', async () => {
    render(<ReporteMensualPage />)

    const septButton = await screen.findByRole('button', { name: /Septiembre 2026 \(2026-09\)/i })
    fireEvent.click(septButton)
    expect(
      await screen.findByText(/No se registraron ingresos ni salidas durante este mes/i),
    ).toBeInTheDocument()

    const octButton = screen.getByRole('button', { name: /Octubre 2026 \(2026-10\)/i })
    fireEvent.click(octButton)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      /No se pudo completar la generación automática/i,
    )
  })
})