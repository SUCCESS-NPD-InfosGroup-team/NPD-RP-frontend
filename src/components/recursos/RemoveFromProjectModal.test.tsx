import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import type { ResourceResponse } from '../../services/resources.types'
import { RemoveFromProjectModal } from './RemoveFromProjectModal'

const mockedGetResourcesApi = vi.hoisted(() => vi.fn())
vi.mock('../../services/resources', () => ({ getResourcesApi: mockedGetResourcesApi }))

const resource = {
  id: 7,
  name: 'Ana Torres',
  hireDate: '2026-01-03',
  version: 4,
  assignment: { project: { id: 2, name: 'DEYEL' } },
} as unknown as ResourceResponse

const saved = { ...resource, version: 5 } as ResourceResponse

function setup(terminateResource = vi.fn().mockResolvedValue(saved), getTerminationReasons = vi.fn().mockResolvedValue([{ id: 2, name: 'Renuncia' }])) {
  mockedGetResourcesApi.mockResolvedValue({ getTerminationReasons, terminateResource })
  const props = { resource, onSaved: vi.fn(), onClose: vi.fn(), onRefresh: vi.fn() }
  render(<RemoveFromProjectModal {...props} />)
  return { ...props, terminateResource }
}

async function chooseReason() {
  await screen.findByRole('option', { name: 'Renuncia' })
  fireEvent.change(screen.getByLabelText('Motivo de desvinculación *'), { target: { value: '2' } })
}

const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Quitar del proyecto' }))

describe('RemoveFromProjectModal', () => {
  beforeEach(() => mockedGetResourcesApi.mockReset())

  it('requires a reason and a date not before the hire date', async () => {
    const { terminateResource } = setup()
    await screen.findByRole('option', { name: 'Renuncia' })

    submit()
    expect(await screen.findByText('Selecciona el motivo de desvinculación.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Fecha de desvinculación *'), { target: { value: '2026-01-01' } })
    submit()
    expect(await screen.findByText('No puede ser anterior al inicio de contrato.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Fecha de desvinculación *'), { target: { value: '' } })
    submit()
    expect(await screen.findByText('Indica la fecha de desvinculación.')).toBeInTheDocument()
    expect(terminateResource).not.toHaveBeenCalled()
  })

  it('posts the termination with the version that was read', async () => {
    const { terminateResource, onSaved } = setup()
    await chooseReason()
    fireEvent.change(screen.getByLabelText('Fecha de desvinculación *'), { target: { value: '2026-12-04' } })
    submit()

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(saved))
    expect(terminateResource).toHaveBeenCalledWith(7, { version: 4, termination: { date: '2026-12-04', reasonId: 2 } })
  })

  it('shows field errors returned by the backend', async () => {
    setup(vi.fn().mockRejectedValue(new ApiRequestError({
      status: 400,
      code: 'VALIDATION_FAILED',
      detail: 'Revisa los datos.',
      errors: [
        { field: 'termination.reasonId', code: 'INVALID', message: 'Motivo inválido.' },
        { field: 'date', code: 'INVALID', message: 'Fecha inválida.' },
        { field: 'version', code: 'REQUIRED', message: 'Falta la versión.' },
      ],
    })))
    await chooseReason()
    submit()

    expect(await screen.findByText('Motivo inválido.')).toBeInTheDocument()
    expect(screen.getByText('Fecha inválida.')).toBeInTheDocument()
    expect(screen.getByText('Falta la versión.')).toBeInTheDocument()
  })

  it('falls back to the detail when a 400 carries no field errors for the form', async () => {
    setup(vi.fn().mockRejectedValue(new ApiRequestError({
      status: 400,
      code: 'VALIDATION_FAILED',
      detail: 'Revisa los datos.',
      errors: [{ field: 'x.date', code: 'INVALID', message: 'Otra.' }],
    })))
    await chooseReason()
    submit()
    expect(await screen.findByText('Revisa los datos.')).toBeInTheDocument()
  })

  it('refreshes the detail on a concurrent modification', async () => {
    const { onRefresh } = setup(vi.fn().mockRejectedValue(new ApiRequestError({
      status: 409, code: 'CONCURRENT_MODIFICATION', detail: 'x', updatedBy: 'maria',
    })))
    await chooseReason()
    submit()

    expect(await screen.findByText(/Otra persona \(maria\) guardó cambios/)).toBeInTheDocument()
    expect(onRefresh).toHaveBeenCalled()
  })

  it('shows the detail of other API errors and the message of unexpected ones', async () => {
    const first = setup(vi.fn().mockRejectedValue(new ApiRequestError({ status: 500, code: 'X', detail: 'Falló el servidor.' })))
    await chooseReason()
    submit()
    expect(await screen.findByText('Falló el servidor.')).toBeInTheDocument()
    expect(first.onSaved).not.toHaveBeenCalled()
  })

  it('shows a generic message for unexpected errors and anonymous concurrency', async () => {
    setup(vi.fn().mockRejectedValue('boom'))
    await chooseReason()
    submit()
    expect(await screen.findByText('No se pudo quitar del proyecto.')).toBeInTheDocument()
  })

  it('tells when the reasons cannot be loaded and closes on cancel', async () => {
    const { onClose } = setup(undefined, vi.fn().mockRejectedValue(new Error('x')))
    expect(await screen.findByText('No se pudieron cargar los motivos.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalled()
  })
})
