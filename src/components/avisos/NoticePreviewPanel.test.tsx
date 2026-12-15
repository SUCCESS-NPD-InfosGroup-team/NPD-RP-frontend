import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import { NoticePreviewPanel } from './NoticePreviewPanel'

vi.mock('../../services/noticeSettings.api', () => ({ noticeSettingsApi: { preview: vi.fn() } }))

describe('NoticePreviewPanel', () => {
  beforeEach(() => vi.clearAllMocks())

  it('shows the real e-mail with the excluded people struck through (CA-06)', async () => {
    vi.mocked(noticeSettingsApi.preview).mockResolvedValue({
      available: true,
      subject: 'Fin de contrato próximo: BANESCO · Portal (30 días)',
      to: [
        { fullName: 'Kathya Mora', email: 'kathya@example.com', excluded: true },
        { fullName: 'Natalia Rivera', email: 'natalia@example.com', excluded: false },
      ],
      cc: [],
      html: '<html><body>Correo</body></html>',
    })
    render(<NoticePreviewPanel type="client-contract-end" version="" />)

    expect(await screen.findByText('Fin de contrato próximo: BANESCO · Portal (30 días)')).toBeInTheDocument()
    expect(screen.getByText('Kathya Mora').tagName).toBe('S')
    expect(screen.getByText('Natalia Rivera').tagName).toBe('LI')
    expect(screen.getByText('—')).toBeInTheDocument()
    const mail = screen.getByTitle('Correo de ejemplo')
    expect(mail).toHaveAttribute('sandbox', '')
    expect(mail).toHaveAttribute('srcdoc', '<html><body>Correo</body></html>')
    expect(noticeSettingsApi.preview).toHaveBeenCalledWith('client-contract-end', expect.any(AbortSignal))
  })

  it('says when nothing of the notice ends in the next year', async () => {
    vi.mocked(noticeSettingsApi.preview).mockResolvedValue({ available: false, subject: null, to: [], cc: [], html: null })
    render(<NoticePreviewPanel type="probation-end" version="" />)

    expect(await screen.findByText(/no hay un correo de ejemplo/)).toBeInTheDocument()
  })

  it('says when the preview cannot be read', async () => {
    vi.mocked(noticeSettingsApi.preview).mockRejectedValue(new Error('down'))
    render(<NoticePreviewPanel type="assignment-end" version="" />)

    expect(await screen.findByText('No se pudo cargar la vista previa.')).toBeInTheDocument()
  })
})
