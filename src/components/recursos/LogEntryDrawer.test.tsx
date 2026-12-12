import { describe, expect, it, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { LogEntryDrawer } from './LogEntryDrawer'
import { getHistoryApi } from '../../services/history'
import { resourcesApi } from '../../services/resources.api'
import { ApiRequestError } from '../../services/projects.types'
import type { TimelineSummary } from '../../services/history.types'

vi.mock('../../services/history', () => ({
  getHistoryApi: vi.fn(),
}))

vi.mock('../../services/resources.api', () => ({
  resourcesApi: {
    getCatalogs: vi.fn(),
  },
}))

const baseSummary: TimelineSummary = {
  probationEvaluation: {
    done: false,
    dueDate: '2027-01-15',
  },
  lastEvaluation: null,
  evaluations: { total: 0, probation: 0, additional: 0 },
  recognitions: { total: 0, lastDate: null },
  incidents: { total: 0, lastDate: null, lastSeverity: null },
  currentRole: {
    role: 'QA Engineer',
    level: 3,
    since: '2026-10-01',
    previousRole: null,
    previousLevel: null,
  },
}

describe('LogEntryDrawer', () => {
  const createEvaluation = vi.fn()
  const createIncident = vi.fn()
  const createRecognition = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    createEvaluation.mockResolvedValue({
      id: 99,
      type: 'EVALUATION',
      date: '2026-12-08',
      title: null,
      description: null,
      loggedBy: 'Admin',
      loggedAt: '2026-12-08T12:00:00Z',
      evaluation: {
        kind: 'PROBATION',
        talentReview: { id: 2, name: 'Cumple expectativas' },
        rating: 4,
        feedbackSource: null,
      },
      incident: null,
      roleChange: null,
    })
    createIncident.mockResolvedValue({
      id: 100,
      type: 'INCIDENT',
      date: '2026-12-08',
      title: 'Ausencia sin aviso',
      description: 'No asistió a la reunión diaria.',
      loggedBy: 'Admin',
      loggedAt: '2026-12-08T12:00:00Z',
      evaluation: null,
      incident: {
        type: 'ATTENDANCE',
        severity: 'MEDIUM',
      },
      roleChange: null,
    })
    vi.mocked(getHistoryApi).mockResolvedValue({
      createEvaluation,
      createIncident,
    } as never)
    vi.mocked(resourcesApi.getCatalogs).mockResolvedValue({
      talentReviews: [
        { id: 2, name: 'Cumple expectativas' },
        { id: 3, name: 'Supera expectativas' },
      ],
    } as never)

    createRecognition.mockResolvedValue({
  id: 103,
  type: 'RECOGNITION',
  date: '2026-12-09',
  title: 'Liderazgo en liberación',
  description: 'Aseguró el despliegue sin incidentes.',
  loggedBy: 'Admin',
  loggedAt: '2026-12-09T12:00:00Z',
  evaluation: null,
  incident: null,
  roleChange: null,
})
vi.mocked(getHistoryApi).mockResolvedValue({
  createEvaluation,
  createRecognition,
  createIncident,
} as never)
  })

  it('does not render when closed', () => {
    render(
      <LogEntryDrawer
        open={false}
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('validates required fields and submits a valid evaluation', async () => {
    const onClose = vi.fn()
    const onSaved = vi.fn()

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={onClose}
        onSaved={onSaved}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Corrige los 2 campos marcados.')
    expect(screen.getByText('Selecciona un resultado de Talent Review.')).toBeInTheDocument()
    expect(screen.getByText('Selecciona una calificación válida entre 1 y 5.')).toBeInTheDocument()
    expect(screen.getByLabelText('Talent Review *')).toHaveFocus()
    expect(createEvaluation).not.toHaveBeenCalled()

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Supera expectativas' })).toBeInTheDocument()
    })

    fireEvent.change(screen.getByLabelText('Talent Review *'), { target: { value: '3' } })
    expect(screen.getByLabelText('Talent Review *')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByRole('alert')).toHaveTextContent('Corrige el campo marcado.')

    fireEvent.change(screen.getByLabelText('Observaciones / Comentarios'), {
      target: { value: 'x'.repeat(501) },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }))
    expect(
      await screen.findByText('Los comentarios no pueden superar los 500 caracteres.'),
    ).toBeInTheDocument()
    expect(screen.getByLabelText('Calificación (1 a 5) *')).toHaveFocus()

    fireEvent.change(screen.getByLabelText('Calificación (1 a 5) *'), { target: { value: '5' } })
    fireEvent.change(screen.getByLabelText('Fuente de retroalimentación'), {
      target: { value: 'Líder NPD' },
    })
    fireEvent.change(screen.getByLabelText('Observaciones / Comentarios'), {
      target: { value: 'Excelente desempeño en el trimestre.' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }))

    await waitFor(() => {
      expect(createEvaluation).toHaveBeenCalledWith('1045', {
        kind: 'PROBATION',
        talentReviewId: 3,
        rating: 5,
        feedbackSource: 'Líder NPD',
        description: 'Excelente desempeño en el trimestre.',
      })
    })
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows API error detail when saving fails and closes on Escape', async () => {
    createEvaluation.mockRejectedValueOnce(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_ERROR',
        detail: 'Datos de evaluación inválidos',
      }),
    )
    const onClose = vi.fn()

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={{
          ...baseSummary,
          probationEvaluation: {
            done: true,
            dueDate: '2027-01-15',
            date: '2026-11-01',
            talentReview: { id: 2, name: 'Cumple expectativas' },
          },
        }}
        onClose={onClose}
        onSaved={vi.fn()}
      />,
    )

    expect(screen.getByLabelText('Tipo de evaluación')).toHaveValue('ADDITIONAL')
    fireEvent.change(screen.getByLabelText('Talent Review *'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Calificación (1 a 5) *'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Datos de evaluación inválidos')
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('validates required fields and submits a valid incident', async () => {
    const onClose = vi.fn()
    const onSaved = vi.fn()

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={onClose}
        onSaved={onSaved}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Incidente' }))
    expect(screen.getByRole('note')).toHaveTextContent(
      'Cada consulta de un incidente queda registrada en la auditoría con el usuario y la fecha.',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Guardar incidente' }))

    // Todos los campos obligatorios se marcan a la vez, cada uno con su mensaje
    expect(await screen.findByRole('alert')).toHaveTextContent('Corrige los 4 campos marcados.')
    const fields = [
      ['Título *', 'Ingresa el título del incidente.'],
      ['Tipo de incidente *', 'Selecciona el tipo de incidente.'],
      ['Severidad *', 'Selecciona la severidad.'],
      ['Descripción *', 'Ingresa la descripción del incidente.'],
    ] as const
    for (const [label, message] of fields) {
      const control = screen.getByLabelText(label)
      expect(control).toHaveAttribute('aria-invalid', 'true')
      expect(control).toHaveClass('is-invalid')
      expect(control).toHaveAccessibleDescription(message)
    }
    expect(screen.getByLabelText('Título *')).toHaveFocus()
    expect(createIncident).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Título *'), {
      target: { value: '  Ausencia sin aviso  ' },
    })
    expect(screen.getByLabelText('Título *')).not.toHaveAttribute('aria-invalid')
    expect(screen.queryByText('Ingresa el título del incidente.')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Tipo de incidente *'), {
      target: { value: 'ATTENDANCE' },
    })
    fireEvent.change(screen.getByLabelText('Severidad *'), {
      target: { value: 'MEDIUM' },
    })
    expect(screen.getByRole('option', { name: 'Baja' })).toHaveValue('LOW')

    fireEvent.change(screen.getByLabelText('Descripción *'), {
      target: { value: '  No asistió a la reunión diaria.  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar incidente' }))

    await waitFor(() => {
      expect(createIncident).toHaveBeenCalledWith('1045', {
        title: 'Ausencia sin aviso',
        type: 'ATTENDANCE',
        severity: 'MEDIUM',
        description: 'No asistió a la reunión diaria.',
      })
    })
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('shows API error detail when saving an incident fails', async () => {
    createIncident.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        code: 'COLLABORATOR_TERMINATED',
        detail: 'El colaborador está de Baja: no se pueden registrar entradas en su historial. No se guardó nada.',
      }),
    )

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Incidente' }))
    fireEvent.change(screen.getByLabelText('Título *'), { target: { value: 'Falta injustificada' } })
    fireEvent.change(screen.getByLabelText('Tipo de incidente *'), { target: { value: 'CONDUCT' } })
    fireEvent.change(screen.getByLabelText('Severidad *'), { target: { value: 'HIGH' } })
    fireEvent.change(screen.getByLabelText('Descripción *'), { target: { value: 'Detalle del caso' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar incidente' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El colaborador está de Baja: no se pueden registrar entradas en su historial. No se guardó nada.',
    )
  })

  it('validates required fields and submits a valid recognition', async () => {
    const onClose = vi.fn()
    const onSaved = vi.fn()

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={onClose}
        onSaved={onSaved}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Reconocimiento' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reconocimiento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Corrige los 2 campos marcados.')
    expect(screen.getByLabelText('Título *')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Título *')).toHaveAccessibleDescription(
      'Ingresa el título del reconocimiento.',
    )
    expect(screen.getByLabelText('Descripción *')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Descripción *')).toHaveAccessibleDescription(
      'Ingresa la descripción del reconocimiento.',
    )
    expect(screen.getByLabelText('Título *')).toHaveFocus()
    expect(createRecognition).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Título *'), {
      target: { value: '  Liderazgo en liberación  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reconocimiento' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Corrige el campo marcado.')
    expect(screen.getByLabelText('Título *')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByLabelText('Descripción *')).toHaveFocus()

    fireEvent.change(screen.getByLabelText('Descripción *'), {
      target: { value: '  Aseguró el despliegue sin incidentes.  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reconocimiento' }))

    await waitFor(() => {
      expect(createRecognition).toHaveBeenCalledWith('1045', {
        title: 'Liderazgo en liberación',
        description: 'Aseguró el despliegue sin incidentes.',
      })
    })
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('marks the fields the API rejects with a 400', async () => {
    createIncident.mockRejectedValueOnce(
      new ApiRequestError({
        status: 400,
        code: 'VALIDATION_FAILED',
        detail: 'No se guardó el registro. Corrige los 2 campos marcados.',
        errors: [
          { field: 'severity', code: 'REQUIRED', message: 'La severidad es obligatoria.' },
          { field: 'title', code: 'TOO_LONG', message: 'El título supera 50 caracteres.' },
          { field: 'unknown', code: 'X', message: 'Ignorado' },
        ],
      }),
    )

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Incidente' }))
    fireEvent.change(screen.getByLabelText('Título *'), { target: { value: 'Falta' } })
    fireEvent.change(screen.getByLabelText('Tipo de incidente *'), { target: { value: 'OTHER' } })
    fireEvent.change(screen.getByLabelText('Severidad *'), { target: { value: 'LOW' } })
    fireEvent.change(screen.getByLabelText('Descripción *'), { target: { value: 'Detalle' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar incidente' }))

    expect(await screen.findByText('La severidad es obligatoria.')).toBeInTheDocument()
    expect(screen.getByLabelText('Título *')).toHaveAccessibleDescription('El título supera 50 caracteres.')
    expect(screen.getByLabelText('Severidad *')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Tipo de incidente *')).not.toHaveAttribute('aria-invalid')
    expect(screen.getByLabelText('Título *')).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('Corrige los 2 campos marcados.')
    expect(screen.queryByText('Ignorado')).not.toBeInTheDocument()
  })

  it('shows the error message of an unexpected failure', async () => {
    createRecognition.mockRejectedValueOnce(new Error('Sin conexión'))

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Reconocimiento' }))
    fireEvent.change(screen.getByLabelText('Título *'), { target: { value: 'x'.repeat(50) } })
    fireEvent.change(screen.getByLabelText('Descripción *'), { target: { value: 'Detalle' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reconocimiento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión')
  })

  it('uses a generic message when the failure has no detail', async () => {
    createEvaluation.mockRejectedValueOnce('boom')

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    fireEvent.change(screen.getByLabelText('Talent Review *'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Calificación (1 a 5) *'), { target: { value: '4' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar evaluación' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo guardar la evaluación.')
  })

  it('locks the form for a collaborator on Baja', () => {
    render(
      <LogEntryDrawer
        open
        isTerminated
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'No se pueden registrar entradas: el colaborador está de Baja.',
    )
    expect(screen.getByLabelText('Talent Review *')).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Incidente' }))
    expect(screen.getByLabelText('Título *')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Guardar incidente' })).toBeDisabled()
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar incidente' }).closest('form')!)
    expect(createIncident).not.toHaveBeenCalled()
  })

  it('shows API error detail when saving a recognition fails', async () => {
    createRecognition.mockRejectedValueOnce(
      new ApiRequestError({
        status: 409,
        code: 'COLLABORATOR_TERMINATED',
        detail: 'El colaborador está de Baja: no se pueden registrar entradas en su historial. No se guardó nada.',
      }),
    )

    render(
      <LogEntryDrawer
        open
        resourceId="1045"
        resourceName="Ana Torres"
        summary={baseSummary}
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Reconocimiento' }))
    fireEvent.change(screen.getByLabelText('Título *'), { target: { value: 'Reconocimiento clave' } })
    fireEvent.change(screen.getByLabelText('Descripción *'), { target: { value: 'Detalle del aporte' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar reconocimiento' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El colaborador está de Baja: no se pueden registrar entradas en su historial. No se guardó nada.',
    )
  })
})