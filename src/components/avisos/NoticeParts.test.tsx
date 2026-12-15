import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ExclusionTable } from './ExclusionTable'
import { NoticeList } from './NoticeList'
import { NoticeRecipientsSection } from './NoticeRecipientsSection'
import { CONTRACT, PROBATION, SUMMARIES } from './noticeSettings.fixtures'
import { SendDaysTimeline } from './SendDaysTimeline'

describe('notice parts', () => {
  it('marks the selected notice and opens another one', async () => {
    const onSelect = vi.fn()
    render(<NoticeList items={SUMMARIES} selected="probation-end" onSelect={onSelect} />)

    expect(screen.getByRole('button', { name: /Fin de probatoria/ })).toHaveAttribute('aria-current', 'true')
    expect(screen.getAllByText('Activo')).toHaveLength(3)
    await userEvent.click(screen.getByRole('button', { name: /Fin de asignación/ }))
    expect(onSelect).toHaveBeenCalledWith('assignment-end')
  })

  it('places each notice on the timeline, at least 40 days wide', () => {
    const { container, rerender } = render(<SendDaysTimeline days={[30, 15]} endLabel="FIN" />)
    expect(screen.getByText('Aviso 1 · 30 días')).toBeInTheDocument()
    expect(screen.getByText('Aviso 2 · 15 días')).toBeInTheDocument()
    expect(screen.getByText('40 d')).toBeInTheDocument()

    rerender(<SendDaysTimeline days={[60, Number.NaN]} endLabel="DÍA 90" />)
    expect(screen.getByText('70 d')).toBeInTheDocument()
    expect(container.querySelectorAll('.avisos-timeline__marker')).toHaveLength(1)

    rerender(<SendDaysTimeline days={[15]} endLabel="DÍA 90" />)
    expect(screen.getByText('Aviso 15 días')).toBeInTheDocument()
    expect(screen.getByText('DÍA 90')).toBeInTheDocument()
  })

  it('shows the fixed sender and roles, with no copy when the notice has none (CA-05)', () => {
    const { rerender } = render(<NoticeRecipientsSection setting={CONTRACT} />)
    expect(screen.getByText('Rol Operations administrator (2)')).toBeInTheDocument()

    rerender(<NoticeRecipientsSection setting={PROBATION} />)
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('Los líderes NPD no reciben correos del sistema.')).toBeInTheDocument()
  })

  it('lists the excluded people and removes one only when it can', async () => {
    const onRemove = vi.fn()
    const { rerender } = render(<ExclusionTable exclusions={CONTRACT.exclusions} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    rerender(<ExclusionTable exclusions={CONTRACT.exclusions} onRemove={onRemove} />)
    const row = screen.getAllByRole('row')[1]
    expect(within(row).getByText('Juan Vela')).toBeInTheDocument()
    await userEvent.click(within(row).getByRole('button', { name: 'Quitar a Kathya Mora de la lista de exclusión' }))
    expect(onRemove).toHaveBeenCalledWith(1)

    rerender(<ExclusionTable exclusions={[{ ...CONTRACT.exclusions[0], excludedAt: '' }]} />)
    expect(screen.getByText('Sin guardar')).toBeInTheDocument()
  })
})
