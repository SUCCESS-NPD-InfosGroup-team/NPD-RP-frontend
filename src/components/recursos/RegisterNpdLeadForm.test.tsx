import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { RegisterNpdLeadForm } from './RegisterNpdLeadForm'
import { getResourcesApi, type ResourcesApi } from '../../services/resources'
import { ApiRequestError } from '../../services/projects.types'
import type { Catalogs } from '../../services/resources.types'

vi.mock('../../services/resources', () => ({ getResourcesApi: vi.fn() }))

const catalogs = {
  positions: [{ id: 4, name: 'Analista' }],
  workModes: [{ id: 1, name: 'Remoto' }],
  genders: [{ id: 1, name: 'Femenino' }],
} as unknown as Catalogs

function setup({
  registerNpdLead = vi.fn().mockResolvedValue({ id: 1124, name: 'Noel Vega' }),
  getCatalogs = vi.fn().mockResolvedValue(catalogs),
} = {}) {
  vi.mocked(getResourcesApi).mockResolvedValue({ getCatalogs, registerNpdLead } as unknown as ResourcesApi)
  const onSaved = vi.fn()
  const onCancel = vi.fn()
  render(<RegisterNpdLeadForm onSaved={onSaved} onCancel={onCancel} />)
  return { registerNpdLead, getCatalogs, onSaved, onCancel }
}

const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const submit = () => fireEvent.click(screen.getByRole('button', { name: 'Registrar Líder NPD' }))

async function fillLead() {
  await screen.findByRole('option', { name: 'Analista' })
  change('N° de empleado *', '1124')
  change('Nombre de empleado *', 'Noel Vega')
  change('Posición en Infosgroup *', '4')
  change('Modalidad laboral *', '1')
  change('Género *', '1')
  change('Fecha de inicio de contrato *', '03082026')
}

const exists = (reason: string, existingResourceId?: number) => new ApiRequestError({
  status: 409,
  code: 'NPD_LEAD_EMPLOYEE_EXISTS',
  detail: 'El N° 1124 ya es de Noel Vega.',
  reason,
  existingResourceId,
  existingResourceName: 'Noel Vega',
})

describe('RegisterNpdLeadForm (SCRUM-242)', () => {
  it('asks only for the employee data, with Activo or Licencia, and explains the registration', async () => {
    setup()
    await screen.findByRole('option', { name: 'Analista' })
    expect(screen.queryByLabelText('Puesto')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Líder NPD *')).not.toBeInTheDocument()
    const status = screen.getByLabelText('Estado *')
    expect(within(status).getAllByRole('option').map((option) => option.textContent)).toEqual(['Activo', 'Licencia'])
    expect(screen.getByRole('heading', { name: 'Registro como Líder NPD' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Así quedará registrado' })).toBeInTheDocument()
    change('Nombre de empleado *', 'Noel Vega')
    expect(screen.getByText('Noel Vega')).toBeInTheDocument()
  })

  it('summarizes the missing required fields and sends nothing', async () => {
    const { registerNpdLead } = setup()
    await screen.findByRole('option', { name: 'Analista' })
    submit()
    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Corrige los 6 campos marcados')
    expect(registerNpdLead).not.toHaveBeenCalled()
  })

  it('registers the lead with POST /resources/npd-leads', async () => {
    const { registerNpdLead, onSaved } = setup()
    await fillLead()
    change('Correo del recurso', 'noel.vega@infosgroup.com')
    change('Estado *', 'LICENCIA')
    submit()

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 1124, name: 'Noel Vega' }))
    expect(registerNpdLead).toHaveBeenCalledWith({
      employeeNumber: '1124', name: 'Noel Vega', email: 'noel.vega@infosgroup.com', positionId: 4, workModeId: 1,
      genderId: 1, hireDate: '2026-08-03', status: 'LICENCIA',
    })
  })

  it('opens the record of someone who is already an employee (CA-19)', async () => {
    setup({ registerNpdLead: vi.fn().mockRejectedValue(exists('NOT_NPD_LEAD', 1124)) })
    await fillLead()
    submit()

    const dialog = await screen.findByRole('dialog', { name: 'Ya tiene un registro de empleado' })
    expect(within(dialog).getByText(/marca «Es Líder NPD»/)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Ver su registro' })).toHaveAttribute('href', '/recursos/1124/editar')
    fireEvent.click(within(dialog).getAllByRole('button', { name: 'Cerrar' }).at(-1) as HTMLElement)
    expect(screen.queryByRole('dialog', { name: 'Ya tiene un registro de empleado' })).not.toBeInTheDocument()
  })

  it('says the person is already a lead', async () => {
    setup({ registerNpdLead: vi.fn().mockRejectedValue(exists('ALREADY_NPD_LEAD', 1124)) })
    await fillLead()
    submit()
    const dialog = await screen.findByRole('dialog', { name: 'Ya está registrado como líder NPD' })
    expect(within(dialog).getByRole('link', { name: 'Ver su registro' })).toBeInTheDocument()
  })

  it('does not offer to open the record of someone on Baja', async () => {
    setup({ registerNpdLead: vi.fn().mockRejectedValue(exists('TERMINATED', 1124)) })
    await fillLead()
    submit()
    const dialog = await screen.findByRole('dialog', { name: 'Está de Baja' })
    expect(within(dialog).queryByRole('link', { name: 'Ver su registro' })).not.toBeInTheDocument()
  })

  it('shows the field errors of the API', async () => {
    setup({
      registerNpdLead: vi.fn().mockRejectedValue(new ApiRequestError({
        status: 400, code: 'VALIDATION_FAILED', detail: 'No se guardó.',
        errors: [{ field: 'email', code: 'EMAIL_TAKEN', message: 'Ese correo ya es de otro empleado.' }],
      })),
    })
    await fillLead()
    submit()
    expect(await screen.findByText('Ese correo ya es de otro empleado.')).toBeInTheDocument()
    expect(screen.getByRole('alert', { name: '' })).toHaveTextContent('Corrige el campo marcado: Correo del recurso')
    change('Correo del recurso', 'otro@infosgroup.com')
    expect(screen.queryByText('Ese correo ya es de otro empleado.')).not.toBeInTheDocument()
  })

  it.each([
    [new ApiRequestError({ status: 403, code: 'FORBIDDEN', detail: '' }), 'Tu perfil no tiene permiso para registrar líderes NPD.'],
    [new ApiRequestError({ status: 503, code: 'SERVICE_UNAVAILABLE', detail: 'La base de datos no responde.' }), 'La base de datos no responde.'],
    [new ApiRequestError({ status: 500, code: 'API_ERROR', detail: 'Boom' }), 'No se pudo registrar el líder NPD'],
    [new Error('offline'), 'No se pudo registrar el líder NPD'],
  ])('explains a failed registration', async (cause, message) => {
    setup({ registerNpdLead: vi.fn().mockRejectedValue(cause) })
    await fillLead()
    submit()
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
  })

  it('retries the lists when they cannot be loaded, and cancels', async () => {
    const getCatalogs = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(catalogs)
    const { onCancel } = setup({ getCatalogs })
    fireEvent.click(await screen.findByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByRole('option', { name: 'Analista' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onCancel).toHaveBeenCalled()
  })
})
