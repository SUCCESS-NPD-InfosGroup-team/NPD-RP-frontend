import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBulkAssign } from '../../hooks/useBulkAssign'
import { BulkAssignmentApiError, bulkAssignmentApi } from '../../services/bulkAssignment.api'
import { getResourcesApi } from '../../services/resources'
import type { Catalogs, ResourceResponse } from '../../services/resources.types'
import type { BulkAssignmentResponse } from '../../services/bulkAssignment.types'
import { buildResourceResponse } from '../../test/fixtures/resourceDetail'
import { BulkAssignmentDataStep } from './BulkAssignmentDataStep'

vi.mock('../../services/resources', () => ({ getResourcesApi: vi.fn() }))
vi.mock('../../services/bulkAssignment.api', () => ({
  bulkAssignmentApi: { assignMembers: vi.fn() },
  BulkAssignmentApiError: class BulkAssignmentApiError extends Error {
    readonly status: number
    readonly code: string
    readonly problem?: { code: string; members?: Array<{
      employeeId: number
      index: number
      currentVersion: number
      updatedBy: string
      updatedAt: string
    }> }

    constructor(status: number, problem?: { code: string; members?: Array<{
      employeeId: number
      index: number
      currentVersion: number
      updatedBy: string
      updatedAt: string
    }> }) {
      super('No se pudo completar la asignación.')
      this.status = status
      this.code = problem?.code ?? 'API_ERROR'
      this.problem = problem
    }
  },
}))

const catalogs: Catalogs = {
  jobTitles: [],
  positions: [],
  businessUnits: [],
  workModes: [],
  genders: [],
  talentReviews: [],
  clientRoles: [{ id: 11, name: 'QA Funcional' }, { id: 12, name: 'Desarrollo' }],
  equipment: [{ id: 21, name: 'Laptop estándar' }, { id: 22, name: 'Laptop avanzada' }],
  terminationReasons: [],
  npdLeads: [{ id: 755, name: 'María Pérez' }, { id: 756, name: 'Luis Gómez' }],
  statuses: [],
}
const getCatalogs = vi.fn<() => Promise<Catalogs>>()
const assignMembers = vi.mocked(bulkAssignmentApi.assignMembers)
const loadResource = vi.fn<(employeeId: number) => Promise<ResourceResponse>>()
const result: BulkAssignmentResponse = {
  project: { id: 51, name: 'Copa Airlines - Comercial' },
  assigned: 1,
  added: 0,
  moved: 1,
  members: [],
}

function Harness({
  withoutVersion = false,
  withoutPreviousProject = false,
  withoutPreviousProjectNames = false,
  withoutContractEndDate = false,
}: {
  withoutVersion?: boolean
  withoutPreviousProject?: boolean
  withoutPreviousProjectNames?: boolean
  withoutContractEndDate?: boolean
} = {}) {
  const assignment = useBulkAssign({ assignMembers, loadResource })
  const { togglePerson, chooseProject } = assignment

  useEffect(() => {
    togglePerson({
      employeeId: 890,
      employeeNumber: '1045',
      name: 'Ana Torres',
      statusCode: 'ACTIVO',
      ...(withoutVersion ? {} : { version: 3 }),
      leaderId: 755,
      clientRoleName: 'QA Funcional',
      ...(withoutPreviousProject
        ? { currentProjectId: null, currentClientName: null, currentProjectName: null }
        : withoutPreviousProjectNames
          ? { currentProjectId: 42, currentClientName: null, currentProjectName: null }
          : {
            currentProjectId: 41,
            currentClientName: 'BANESCO',
            currentProjectName: 'Programa de automatización',
          }),
    })
    chooseProject({
      id: 51,
      name: 'Copa Airlines - Comercial',
      client: { id: 4, name: 'COPA' },
      teamSize: 2,
      contractEndDate: withoutContractEndDate ? null : '2027-12-31',
    })
  }, [chooseProject, togglePerson, withoutContractEndDate, withoutPreviousProject, withoutPreviousProjectNames, withoutVersion])

  return (
    <>
      <button type="button" onClick={() => void assignment.submit()}>Enviar</button>
      <BulkAssignmentDataStep assignment={assignment} />
    </>
  )
}

describe('BulkAssignmentDataStep', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCatalogs.mockResolvedValue(catalogs)
    vi.mocked(getResourcesApi).mockResolvedValue({ getCatalogs } as never)
    assignMembers.mockResolvedValue(result)
    loadResource.mockResolvedValue(buildResourceResponse({ id: 890, version: 4 }))
  })

  it('loads catalogs, supports common values, per-person overrides and project moves', async () => {
    render(<Harness />)

    expect(screen.getByRole('status')).toHaveTextContent('Cargando catálogos')
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))
    expect(screen.getByText('Sale de BANESCO · Programa de automatización')).toBeInTheDocument()
    expect(screen.getByText('#1045')).toBeInTheDocument()
    expect(screen.getByText('Líder NPD para Ana Torres')).toHaveClass('sr-only')
    expect(screen.getByText('Fecha fin para Ana Torres')).toHaveClass('sr-only')
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Colaborador',
      'Líder NPD *',
      'Rol en cliente',
      'Fecha final',
      'Equipo / laptop',
    ])
    await waitFor(() => expect(screen.getByLabelText('Rol en cliente para Ana Torres')).toHaveValue('11'))

    fireEvent.change(screen.getByLabelText('Líder NPD'), { target: { value: '755' } })
    fireEvent.change(screen.getByLabelText('Rol en cliente'), { target: { value: '12' } })
    fireEvent.change(screen.getByLabelText('Equipo / laptop'), { target: { value: '22' } })
    const commonEndDate = screen.getByLabelText('Fecha final')
    expect(commonEndDate).toHaveAttribute('type', 'text')
    expect(commonEndDate).toHaveAttribute('placeholder', 'dd/mm/aaaa')
    commonEndDate.focus()
    fireEvent.change(commonEndDate, { target: { value: '31/10/2027' } })
    expect(commonEndDate).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a todos' }))

    expect(screen.getByLabelText('Líder NPD para Ana Torres')).toHaveValue('755')
    expect(screen.getByLabelText('Rol en cliente para Ana Torres')).toHaveValue('12')
    expect(screen.getByLabelText('Equipo / laptop para Ana Torres')).toHaveValue('22')
    expect(screen.getByLabelText('Fecha fin para Ana Torres')).toHaveValue('31/10/2027')

    fireEvent.change(screen.getByLabelText('Líder NPD para Ana Torres'), { target: { value: '756' } })
    expect(screen.getByLabelText('Líder NPD para Ana Torres')).toHaveValue('756')
  })

  it('keeps focus while typing a four-digit year and submits the normalized date', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    const futureYear = String(new Date().getFullYear() + 1)
    const dateText = `05/12/${futureYear}`
    const endDate = screen.getByLabelText('Fecha final')
    endDate.focus()
    fireEvent.change(endDate, { target: { value: dateText.slice(0, -1) } })
    expect(endDate).toHaveValue(dateText.slice(0, -1))
    expect(endDate).toHaveFocus()

    fireEvent.change(endDate, { target: { value: dateText } })
    expect(endDate).toHaveValue(dateText)
    expect(endDate).toHaveFocus()
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a todos' }))
    expect(screen.getByLabelText('Fecha fin para Ana Torres')).toHaveValue(dateText)

    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(assignMembers).toHaveBeenCalledWith(51, expect.objectContaining({
      members: [expect.objectContaining({ employeeId: 890, endDate: `${futureYear}-12-05` })],
    })))
  })

  it('keeps date and indefinite mutually exclusive for common and individual values', async () => {
    render(<Harness />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    fireEvent.change(screen.getByLabelText('Fecha final'), { target: { value: '31/10/2027' } })
    const commonIndefinite = screen.getByRole('checkbox', { name: 'Indefinido' })
    const rowIndefinite = screen.getByRole('checkbox', { name: 'Indefinido para Ana Torres' })
    fireEvent.click(commonIndefinite)
    expect(screen.getByLabelText('Fecha final')).toBeDisabled()
    expect(screen.getByLabelText('Fecha final')).toHaveValue('')

    fireEvent.click(screen.getByRole('button', { name: 'Aplicar a todos' }))
    expect(rowIndefinite).toBeChecked()
    expect(screen.getByLabelText('Fecha fin para Ana Torres')).toBeDisabled()
    expect(screen.getByLabelText('Fecha fin para Ana Torres')).toHaveValue('')
  })

  it('retries a failed catalog request and reports an empty lead catalog', async () => {
    getCatalogs.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      ...catalogs,
      npdLeads: [],
    })
    render(<Harness />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('No se pudieron cargar los catálogos')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(getCatalogs).toHaveBeenCalledTimes(2))
    expect(await screen.findByText(/No hay líderes NPD disponibles/)).toBeInTheDocument()
    expect(screen.getByLabelText('Líder NPD')).toBeDisabled()
  })

  it('loads catalogs from an in-flight response', async () => {
    let resolveCatalogs: (result: Catalogs) => void = () => undefined
    getCatalogs.mockImplementationOnce(() => new Promise((resolve) => { resolveCatalogs = resolve }))
    render(<Harness />)

    expect(screen.getByRole('status')).toHaveTextContent('Cargando catálogos')
    await waitFor(() => expect(getCatalogs).toHaveBeenCalledTimes(1))
    await act(async () => resolveCatalogs(catalogs))
    expect(await screen.findAllByRole('option', { name: 'Luis Gómez' })).toHaveLength(2)
  })

  it('shows the project context and a move warning only when a collaborator changes project', async () => {
    const { unmount } = render(<Harness />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    expect(screen.getByRole('note', { name: 'Información del proyecto' })).toHaveTextContent(
      'Proyecto: COPA · Copa Airlines - Comercial · fin de contrato 31 dic 2027. Cada colaborador guarda su propio líder, rol y fecha final.',
    )
    expect(screen.getByRole('note', { name: 'Cambio de proyecto' })).toHaveTextContent(
      '1 colaborador cambia de proyecto. Una persona está en un solo proyecto: al asignarla, sale del anterior. El cambio queda en la auditoría.',
    )
    unmount()

    render(<Harness withoutPreviousProject withoutContractEndDate />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))
    expect(screen.getByRole('note', { name: 'Información del proyecto' })).not.toHaveTextContent('fin de contrato')
    expect(screen.queryByRole('note', { name: 'Cambio de proyecto' })).not.toBeInTheDocument()
  })

  it('shows a source chip when an inactive previous project has no names', async () => {
    render(<Harness withoutPreviousProjectNames />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    expect(screen.getByText('Sale de No especificado · Proyecto no especificado')).toBeInTheDocument()
  })

  it('marks identified conflict rows and reloads the updated resource before retrying', async () => {
    assignMembers.mockRejectedValueOnce(new BulkAssignmentApiError(409, {
      code: 'CONCURRENT_MODIFICATION',
      members: [{
        employeeId: 890,
        index: 0,
        currentVersion: 4,
        updatedBy: 'mrodriguez',
        updatedAt: '2026-10-07T09:12:00Z',
      }],
    }))
    render(<Harness />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText(/versión actual 4/)).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Ana Torres/ })).toHaveClass('is-conflict')
    fireEvent.click(screen.getByRole('button', { name: 'Recargar registro de Ana Torres' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /Ana Torres/ })).not.toHaveClass('is-conflict'))
    expect(loadResource).toHaveBeenCalledWith(890)
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    await waitFor(() => expect(assignMembers).toHaveBeenCalledTimes(2))
    expect(assignMembers).toHaveBeenLastCalledWith(51, expect.objectContaining({
      members: [expect.objectContaining({ employeeId: 890, version: 4 })],
    }))
  })

  it('marks a conflict row using its employeeId and reloads the affected resource', async () => {
    assignMembers.mockRejectedValueOnce(new BulkAssignmentApiError(409, {
      code: 'CONCURRENT_MODIFICATION',
      members: [{
        employeeId: 890,
        index: 0,
        currentVersion: 4,
        updatedBy: 'mrodriguez',
        updatedAt: '2026-10-07T09:12:00Z',
      }],
    }))
    render(<Harness />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(await screen.findByText(/Modificado por mrodriguez/)).toBeInTheDocument()
    expect(screen.getByText(/versión actual 4/)).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Ana Torres/ })).toHaveClass('is-conflict')
    fireEvent.click(screen.getByRole('button', { name: 'Recargar registro de Ana Torres' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /Ana Torres/ })).not.toHaveClass('is-conflict'))
    expect(loadResource).toHaveBeenCalledWith(890)
  })

  it('shows selected resources without versions in step 2 and never submits them', async () => {
    render(<Harness withoutVersion />)
    await waitFor(() => expect(screen.getAllByRole('option', { name: 'María Pérez' })).toHaveLength(2))

    expect(screen.getByRole('row', { name: /Ana Torres/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Ana Torres/ })).toHaveTextContent('Falta la versión del recurso')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(screen.getByText(/falta la versión del registro/)).toBeInTheDocument()
    expect(assignMembers).not.toHaveBeenCalled()
  })
})
