import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import { ApiRequestError } from '../../services/projects.types'
import { CONTRACT, PROBATION } from './noticeSettings.fixtures'
import { NoticeEditor } from './NoticeEditor'

vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { fullName: 'Ana Ops' } }) }))
vi.mock('../../services/noticeSettings.api', () => ({ noticeSettingsApi: { save: vi.fn() } }))

const saveButton = () => screen.getByRole('button', { name: 'Guardar cambios' })

describe('NoticeEditor', () => {
  beforeEach(() => vi.clearAllMocks())

  it('marks a day that is not a whole number above 0 and does not save (CA-07)', async () => {
    const user = userEvent.setup()
    render(<NoticeEditor setting={CONTRACT} onSaved={vi.fn()} />)
    const second = screen.getByLabelText('Segundo aviso')

    await user.clear(second)
    await user.type(second, '0')

    expect(second).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByText('Debe ser un número entero mayor que 0.')).toBeInTheDocument()
    expect(screen.getByText('Corrige el campo marcado para guardar.')).toBeInTheDocument()
    expect(saveButton()).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(second).toHaveValue('15')
    expect(saveButton()).toBeDisabled()
  })

  it('excludes a recipient and removes an exclusion before saving (CA-03, CA-04)', async () => {
    const user = userEvent.setup()
    const onSaved = vi.fn()
    vi.mocked(noticeSettingsApi.save).mockResolvedValue(CONTRACT)
    render(<NoticeEditor setting={CONTRACT} onSaved={onSaved} />)
    const search = screen.getByRole('combobox', { name: 'Buscar destinatario por nombre o correo' })

    await user.type(search, 'nadie{Enter}')
    expect(screen.getByText('Elige a una persona de la lista de destinatarios.')).toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'natalia@example.com')
    await user.click(screen.getByRole('button', { name: 'Excluir' }))
    const table = screen.getByRole('table')
    expect(within(table).getByText('Natalia Rivera')).toBeInTheDocument()
    expect(within(table).getByText('Ana Ops')).toBeInTheDocument()
    expect(within(table).getByText('Sin guardar')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Quitar a Kathya Mora de la lista de exclusión' }))
    await user.click(saveButton())

    expect(noticeSettingsApi.save).toHaveBeenCalledWith('client-contract-end', {
      sendDays: [30, 15],
      excludedUserIds: [2],
    })
    expect(onSaved).toHaveBeenCalledWith(CONTRACT)
  })

  it('shows the field errors of the API under their field', async () => {
    const user = userEvent.setup()
    vi.mocked(noticeSettingsApi.save).mockRejectedValue(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: 'x',
        errors: [{ field: 'sendDays[0]', code: 'OUT_OF_RANGE', message: 'Debe ser un número entero entre 1 y 89.' }],
      }),
    )
    render(<NoticeEditor setting={PROBATION} onSaved={vi.fn()} />)
    const day = screen.getByLabelText('Aviso')

    await user.clear(day)
    await user.type(day, '120')
    await user.click(saveButton())

    expect(await screen.findByText('Debe ser un número entero entre 1 y 89.')).toBeInTheDocument()
    expect(screen.getByText('Sin cambios registrados. Cada cambio queda en la auditoría.')).toBeInTheDocument()
  })

  it('tells when the changes could not be saved', async () => {
    const user = userEvent.setup()
    vi.mocked(noticeSettingsApi.save).mockRejectedValue(new Error('down'))
    render(<NoticeEditor setting={CONTRACT} onSaved={vi.fn()} />)

    await user.type(screen.getByLabelText('Primer aviso'), '0')
    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron guardar los cambios.')
  })
})
