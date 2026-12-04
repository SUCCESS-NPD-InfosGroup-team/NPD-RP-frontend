import { fireEvent, render, screen } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiRequestError } from '../../services/projects.types'
import { getResourcesApi } from '../../services/resources'
import { resourcesApi } from '../../services/resources.api'
import type { ResourceResponse } from '../../services/resources.types'
import { todayIso } from '../../utils/dates'
import { ExtendEndDateModal } from './ExtendEndDateModal'

vi.mock('../../services/resources', () => ({ getResourcesApi: vi.fn() }))
vi.mock('../../services/api', () => ({ apiFetch: mockedApiFetch }))

const extendEndDate = vi.fn()
const mockedApiFetch = vi.hoisted(() => vi.fn())
const resource: ResourceResponse = {
  id: 7,
  employeeNumber: '1045',
  name: 'Ana Torres',
  email: null,
  jobTitle: null,
  position: null,
  level: 3,
  businessUnit: null,
  workMode: null,
  gender: null,
  talentReview: null,
  hireDate: '2026-01-03',
  onProbation: false,
  probationEndDate: null,
  status: { code: 'ACTIVO', label: 'Activo' },
  situation: { code: 'PENDIENTE_CONFIRMACION', label: 'Pendiente de confirmación' },
  assignment: {
    client: { id: 1, name: 'BANESCO' },
    project: { id: 2, name: 'DEYEL', contractEndDate: null },
    leader: null,
    clientRole: null,
    equipment: null,
    endDate: '2026-11-30',
    indefinite: false,
    clientContactEmail: null,
    daysToEndDate: -3,
  },
  termination: null,
  fieldsToFix: [],
  version: 7,
  updatedAt: '2026-11-01T10:00:00Z',
  updatedBy: 'maria',
}

function renderModal(overrides: Partial<ComponentProps<typeof ExtendEndDateModal>> = {}) {
  const props = {
    resource,
    onSaved: vi.fn(),
    onClose: vi.fn(),
    onNotPending: vi.fn(),
    onRefresh: vi.fn(),
    ...overrides,
  }
  return { ...render(<ExtendEndDateModal {...props} />), props }
}

function tomorrowIso(): string {
  const date = new Date()
  date.setDate(date.getDate() + 1)
  return todayIso(date)
}

describe('ExtendEndDateModal', () => {
  beforeEach(() => {
    extendEndDate.mockReset()
    mockedApiFetch.mockReset()
    vi.mocked(getResourcesApi).mockResolvedValue({ extendEndDate } as never)
  })

  it('submits through the planner end-date-extension endpoint', async () => {
    const updated = { ...resource, version: 8, situation: { code: 'ASIGNADO' as const, label: 'Asignado' } }
    mockedApiFetch.mockResolvedValue(new Response(JSON.stringify(updated), { status: 200 }))
    vi.mocked(getResourcesApi).mockResolvedValue(resourcesApi)
    const { props } = renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await vi.waitFor(() => expect(props.onSaved).toHaveBeenCalledWith(updated))
    expect(mockedApiFetch).toHaveBeenCalledWith('planner', '/resources/7/end-date-extension', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ version: 7, endDate: '2027-03-31' }),
    }))
  })

  it('requires a date unless the assignment is indefinite', () => {
    renderModal()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('Indica una fecha final o marca Indefinido.')).toBeInTheDocument()
    expect(extendEndDate).not.toHaveBeenCalled()
  })

  it('rejects a past date and allows today as the minimum', () => {
    renderModal()
    const date = screen.getByLabelText('Fecha final *')
    expect(date).toHaveAttribute('min', todayIso())
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    fireEvent.change(date, { target: { value: todayIso(yesterday) } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(screen.getByText('La fecha final no puede estar en el pasado.')).toBeInTheDocument()
    expect(extendEndDate).not.toHaveBeenCalled()
  })

  it('clears and disables the date when Indefinido is checked', () => {
    renderModal()
    const date = screen.getByLabelText('Fecha final *')
    fireEvent.change(date, { target: { value: tomorrowIso() } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Indefinido' }))

    expect(date).toHaveValue('')
    expect(date).toBeDisabled()
  })

  it('sends the version and end date and returns the saved resource', async () => {
    const updated = { ...resource, situation: { code: 'ASIGNADO' as const, label: 'Asignado' } }
    extendEndDate.mockResolvedValue(updated)
    const { props } = renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await screen.findByRole('button', { name: 'Guardar' })
    expect(extendEndDate).toHaveBeenCalledWith(7, { version: 7, endDate: '2027-03-31' })
    expect(props.onSaved).toHaveBeenCalledWith(updated)
  })

  it('sends indefinite true and omits the date', async () => {
    extendEndDate.mockResolvedValue({ ...resource, version: 8 })
    renderModal()
    fireEvent.click(screen.getByRole('checkbox', { name: 'Indefinido' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await vi.waitFor(() => expect(extendEndDate).toHaveBeenCalledWith(7, { version: 7, indefinite: true }))
  })

  it('shows backend validation errors associated with the date field', async () => {
    extendEndDate.mockRejectedValue(new ApiRequestError({
      status: 400,
      code: 'VALIDATION_FAILED',
      detail: 'Fecha no válida.',
      errors: [{ field: 'endDate', code: 'DATE_IN_PAST', message: 'El backend rechazó la fecha.' }],
    }))
    renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByText('El backend rechazó la fecha.')).toBeInTheDocument()
    expect(screen.getByLabelText('Fecha final *')).toHaveAttribute('aria-invalid', 'true')
  })

  it('keeps the modal open and refreshes after a concurrent modification', async () => {
    extendEndDate.mockRejectedValue(new ApiRequestError({
      status: 409,
      code: 'CONCURRENT_MODIFICATION',
      detail: 'Otra persona guardó cambios.',
      currentVersion: 8,
      updatedBy: 'maria',
    }))
    const { props } = renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Otra persona (maria) guardó cambios')
    expect(props.onRefresh).toHaveBeenCalledOnce()
    expect(props.onClose).not.toHaveBeenCalled()
  })

  it('closes, refreshes, and reports a resource that is no longer pending', async () => {
    extendEndDate.mockRejectedValue(new ApiRequestError({
      status: 409,
      code: 'NOT_PENDING_CONFIRMATION',
      detail: 'El recurso ya fue confirmado.',
    }))
    const { props } = renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    await vi.waitFor(() => expect(props.onClose).toHaveBeenCalledOnce())
    expect(props.onRefresh).toHaveBeenCalledOnce()
    expect(props.onNotPending).toHaveBeenCalledWith('El recurso ya fue confirmado.')
  })

  it.each([403, 404, 503])('shows an HTTP %s error without closing the modal', async (status) => {
    extendEndDate.mockRejectedValue(new ApiRequestError({
      status,
      code: status === 403 ? 'FORBIDDEN' : status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE',
      detail: 'No se pudo completar la operación.',
    }))
    const { props } = renderModal()
    fireEvent.change(screen.getByLabelText('Fecha final *'), { target: { value: '2027-03-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo completar la operación.')
    expect(props.onClose).not.toHaveBeenCalled()
  })
})
