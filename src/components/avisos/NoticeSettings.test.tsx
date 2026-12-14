import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import { ApiRequestError } from '../../services/projects.types'
import { CONTRACT, PROBATION, SUMMARIES } from './noticeSettings.fixtures'
import { NoticeSettings } from './NoticeSettings'

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { fullName: 'Ana Ops' } }) }))
vi.mock('../../services/noticeSettings.api', () => ({
  noticeSettingsApi: { list: vi.fn(), get: vi.fn(), save: vi.fn(), preview: vi.fn() },
}))

describe('NoticeSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(noticeSettingsApi.list).mockResolvedValue({ items: SUMMARIES })
    vi.mocked(noticeSettingsApi.preview).mockResolvedValue({ available: false, subject: null, to: [], cc: [], html: null })
    vi.mocked(noticeSettingsApi.get).mockImplementation(async (type) =>
      type === 'probation-end' ? PROBATION : CONTRACT,
    )
  })

  it('lists the three notices with their summaries (CA-10)', async () => {
    render(<NoticeSettings />)

    const list = await screen.findByRole('navigation', { name: 'Tipos de aviso' })
    expect(within(list).getAllByRole('button')).toHaveLength(3)
    expect(within(list).getByText('A Customer Success con copia a Operaciones · 30 y 15 días · 1 excluido'))
      .toBeInTheDocument()
    expect(within(list).getByText('A Operaciones · 15 días antes del día 90')).toBeInTheDocument()
    expect(within(list).getByText('A Customer Success · 30, 15 y 7 días · 2 excluidos')).toBeInTheDocument()
    expect(within(list).queryByText(/vacaciones/i)).not.toBeInTheDocument()
  })

  it('shows the days, the fixed recipients and the exclusion list of a notice (CA-01, CA-03, CA-05)', async () => {
    render(<NoticeSettings />)

    expect(await screen.findByRole('heading', { name: 'Fin de contrato de cliente' })).toBeInTheDocument()
    expect(screen.getByLabelText('Primer aviso')).toHaveValue('30')
    expect(screen.getByLabelText('Segundo aviso')).toHaveValue('15')
    expect(screen.getByText('noreply@npd-planner.com')).toBeInTheDocument()
    expect(screen.getByText('Rol Customer Success (4)')).toBeInTheDocument()
    expect(screen.getByText('Rol Operations administrator (2)')).toBeInTheDocument()
    const table = screen.getByRole('table')
    expect(within(table).getByText('Kathya Mora')).toBeInTheDocument()
    expect(within(table).getByText('02/12/2026')).toBeInTheDocument()
  })

  it('opens another notice from the list', async () => {
    const user = userEvent.setup()
    render(<NoticeSettings />)
    await screen.findByRole('heading', { name: 'Fin de contrato de cliente' })

    await user.click(screen.getByRole('button', { name: /Fin de probatoria/ }))

    expect(await screen.findByRole('heading', { name: 'Fin de probatoria' })).toBeInTheDocument()
    expect(noticeSettingsApi.get).toHaveBeenLastCalledWith('probation-end', expect.any(AbortSignal))
    expect(screen.getByText(/se reenvía cada 7 días/)).toBeInTheDocument()
    expect(screen.getByText('Nadie está excluido. Todos los destinatarios reciben este aviso.')).toBeInTheDocument()
  })

  it('saves the changes, shows the saved notice and refreshes the list (CA-02, CA-09)', async () => {
    const user = userEvent.setup()
    vi.mocked(noticeSettingsApi.save).mockResolvedValue({
      ...CONTRACT,
      sendDays: [45, 15],
      lastChange: { by: 'Ana Ops', at: '2026-12-14T15:00:00Z' },
    })
    render(<NoticeSettings />)
    const first = await screen.findByLabelText('Primer aviso')

    await user.clear(first)
    await user.type(first, '45')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(noticeSettingsApi.save).toHaveBeenCalledWith('client-contract-end', {
      sendDays: [45, 15],
      excludedUserIds: [1],
    })
    expect(await screen.findByText(/Último cambio: Ana Ops/)).toBeInTheDocument()
    expect(noticeSettingsApi.list).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  })

  it('explains a 403 (CA-08)', async () => {
    vi.mocked(noticeSettingsApi.list).mockRejectedValue(
      new ApiRequestError({ status: 403, code: 'FORBIDDEN', detail: 'x' }),
    )
    render(<NoticeSettings />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Solo lo hace el administrador de Operaciones.')
  })

  it('shows a generic error when the notice cannot be read', async () => {
    vi.mocked(noticeSettingsApi.get).mockRejectedValue(new Error('down'))
    render(<NoticeSettings />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los avisos.')
  })
})
