// TEMPORAL SCRUM-84: eliminar al conectar la API real (SCRUM-88)
import { ApiRequestError } from '../projects.types'
import type { Catalogs, ExtendEndDateRequest, NpdLeadRequest, ResourceRequest, ResourceResponse, ResourceUpdateRequest, TerminateResourceRequest } from '../resources.types'
import { addDaysIso, todayIso } from '../../utils/dates'

const catalogs: Catalogs = {
  jobTitles: [{ id: 1, name: 'Analista De Pruebas De Calidad De Software' }, { id: 2, name: 'Desarrollador De Software' }],
  positions: [{ id: 4, name: 'Analista de Pruebas de Calidad Sr.' }, { id: 5, name: 'Analista de Pruebas de Calidad Jr.' }],
  businessUnits: [{ id: 2, name: 'IFP' }, { id: 3, name: 'Testing' }],
  workModes: [{ id: 1, name: 'Presencial - L/S' }, { id: 2, name: 'Remoto' }, { id: 3, name: 'Híbrido' }],
  genders: [{ id: 1, name: 'Femenino' }, { id: 2, name: 'Masculino' }],
  talentReviews: [{ id: 1, name: 'Alto desempeño' }, { id: 2, name: 'Desempeño esperado' }],
  clientRoles: [{ id: 7, name: 'QA Funcional' }, { id: 8, name: 'QA Automatizador' }],
  equipment: [{ id: 1, name: 'Cliente' }, { id: 2, name: 'Laptop Infosgroup' }],
  terminationReasons: [{ id: 1, name: 'Renuncia' }, { id: 2, name: 'Fin de contrato' }],
  npdLeads: [{ id: 1, name: 'Noel Vega' }, { id: 2, name: 'Mara Sol' }],
  statuses: [{ code: 'ACTIVO', label: 'Activo' }, { code: 'LICENCIA', label: 'Licencia' }, { code: 'BAJA', label: 'Baja' }],
}

const resources: ResourceResponse[] = []
const takenEmployeeNumbers = new Map([['1045', { id: 1045, name: 'Ana Torres' }]])

const find = (items: { id: number; name: string }[], id: number | null) => items.find((item) => item.id === id) ?? null

export const resourcesMock = {
  async getNpdLeads() { return catalogs.npdLeads },
  async getClientRoles() { return catalogs.clientRoles },
  async getCatalogs(): Promise<Catalogs> { return catalogs },
  async createResource(input: ResourceRequest): Promise<ResourceResponse> {
    const taken = takenEmployeeNumbers.get(input.employeeNumber)
    if (taken) {
      throw new ApiRequestError({
        status: 409,
        code: 'EMPLOYEE_NUMBER_TAKEN',
        detail: `El N° ${input.employeeNumber} ya está registrado (${taken.name}).`,
        existingResourceId: taken.id,
        existingResourceName: taken.name,
      })
    }
    const id = 2000 + resources.length
    const resource: ResourceResponse = {
      id,
      employeeNumber: input.employeeNumber,
      name: input.name,
      email: input.email,
      jobTitle: find(catalogs.jobTitles, input.jobTitleId),
      position: find(catalogs.positions, input.positionId),
      level: input.level,
      businessUnit: find(catalogs.businessUnits, input.businessUnitId),
      workMode: find(catalogs.workModes, input.workModeId),
      gender: find(catalogs.genders, input.genderId),
      talentReview: find(catalogs.talentReviews, input.talentReviewId),
      hireDate: input.hireDate,
      onProbation: input.onProbation,
      probationEndDate: addDaysIso(input.hireDate, 90),
      status: catalogs.statuses.find((status) => status.code === input.status) ?? catalogs.statuses[0],
      situation: input.assignment ? { code: 'ASIGNADO', label: 'Asignado' } : { code: 'SIN_PROYECTO', label: 'Sin proyecto' },
      assignment: null,
      termination: null,
      fieldsToFix: [],
      version: 0,
      updatedAt: new Date().toISOString(),
      updatedBy: 'mock',
    }
    resources.push(resource)
    takenEmployeeNumbers.set(input.employeeNumber, { id, name: input.name })
    return resource
  },
  /** An NPD lead is registered as a resource without project, marked (SCRUM-242) */
  async registerNpdLead(input: NpdLeadRequest): Promise<ResourceResponse> {
    const resource = await resourcesMock.createResource({
      ...input, jobTitleId: null, level: null, businessUnitId: null, talentReviewId: null, onProbation: false,
      termination: null, assignment: null,
    })
    Object.assign(resource, { npdLead: true, collaborators: 0, situation: { code: 'LIDER_NPD', label: 'Líder NPD' } })
    catalogs.npdLeads.push({ id: resource.id, name: resource.name })
    return resource
  },
  async updateResource(id: number | string, input: ResourceUpdateRequest): Promise<ResourceResponse> {
    const index = resources.findIndex((item) => String(item.id) === String(id))
    if (index === -1) throw new ApiRequestError({ status: 404, code: 'NOT_FOUND', detail: 'No existe el recurso.' })
    const current = resources[index]
    if (current.version !== input.version) {
      throw new ApiRequestError({ status: 409, code: 'CONCURRENT_MODIFICATION', detail: 'Otra persona guardó el registro.', updatedBy: current.updatedBy })
    }
    const updated: ResourceResponse = {
      ...current,
      employeeNumber: input.employeeNumber,
      name: input.name,
      email: input.email,
      level: input.level,
      hireDate: input.hireDate,
      onProbation: input.onProbation,
      status: catalogs.statuses.find((status) => status.code === input.status) ?? current.status,
      version: current.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: 'mock',
    }
    resources[index] = updated
    return updated
  },
  async extendEndDate(id: number | string, input: ExtendEndDateRequest): Promise<ResourceResponse> {
    const resource = resources.find((item) => String(item.id) === String(id))
    if (!resource) throw new ApiRequestError({ status: 404, code: 'NOT_FOUND', detail: 'No existe el recurso.' })

    const errors: NonNullable<ConstructorParameters<typeof ApiRequestError>[0]['errors']> = []
    if (input.version === undefined) {
      errors.push({ field: 'version', code: 'REQUIRED', message: 'La versión es obligatoria.' })
    } else if (input.version !== resource.version) {
      throw new ApiRequestError({
        status: 409,
        code: 'CONCURRENT_MODIFICATION',
        detail: 'Otra persona guardó el registro.',
        updatedBy: resource.updatedBy,
      })
    }
    if (input.indefinite && input.endDate) {
      errors.push({ field: 'endDate', code: 'CONFLICTING_VALUES', message: 'Elige una fecha o indefinido, no ambos.' })
    } else if (!input.indefinite && !input.endDate) {
      errors.push({ field: 'endDate', code: 'REQUIRED', message: 'Indica una fecha final o marca Indefinido.' })
    } else if (input.endDate && input.endDate < todayIso()) {
      errors.push({ field: 'endDate', code: 'DATE_IN_PAST', message: 'La fecha final no puede estar en el pasado.' })
    }
    if (errors.length) {
      throw new ApiRequestError({ status: 400, code: 'VALIDATION_FAILED', detail: 'Revisa la fecha final.', errors })
    }
    if (resource.situation.code !== 'PENDIENTE_CONFIRMACION' || !resource.assignment || resource.status.code === 'BAJA') {
      throw new ApiRequestError({
        status: 409,
        code: 'NOT_PENDING_CONFIRMATION',
        detail: 'El recurso ya no está pendiente de confirmación.',
      })
    }

    const today = todayIso()
    const daysToEndDate = input.endDate
      ? Math.round((Date.parse(`${input.endDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
      : null
    const updated: ResourceResponse = {
      ...resource,
      situation: { code: 'ASIGNADO', label: 'Asignado' },
      assignment: {
        ...resource.assignment,
        endDate: input.indefinite ? null : input.endDate ?? null,
        indefinite: input.indefinite === true,
        daysToEndDate,
      },
      version: resource.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: 'mock',
    }
    resources[resources.indexOf(resource)] = updated
    return updated
  },
  async getTerminationReasons() { return catalogs.terminationReasons },
  async terminateResource(id: number | string, input: TerminateResourceRequest): Promise<ResourceResponse> {
    const index = resources.findIndex((item) => String(item.id) === String(id))
    if (index === -1) throw new ApiRequestError({ status: 404, code: 'NOT_FOUND', detail: 'No existe el recurso.' })
    const resource = resources[index]
    if (input.version !== resource.version) {
      throw new ApiRequestError({
        status: 409,
        code: 'CONCURRENT_MODIFICATION',
        detail: 'Otra persona guardó el registro.',
        updatedBy: resource.updatedBy,
      })
    }
    const reason = find(catalogs.terminationReasons, input.termination.reasonId)
    if (!reason) {
      throw new ApiRequestError({
        status: 400,
        code: 'VALIDATION_FAILED',
        detail: 'Revisa el motivo.',
        errors: [{ field: 'reasonId', code: 'INVALID', message: 'Motivo de desvinculación no válido.' }],
      })
    }
    const updated: ResourceResponse = {
      ...resource,
      status: catalogs.statuses.find((status) => status.code === 'BAJA') ?? resource.status,
      situation: { code: 'SIN_PROYECTO', label: 'Sin proyecto' },
      assignment: null,
      termination: { date: input.termination.date, reason },
      version: resource.version + 1,
      updatedAt: new Date().toISOString(),
      updatedBy: 'mock',
    }
    resources[index] = updated
    return updated
  },
  async getResource(id: number | string): Promise<ResourceResponse> {
    const resource = resources.find((item) => String(item.id) === String(id))
    if (!resource) throw new ApiRequestError({ status: 404, code: 'NOT_FOUND', detail: 'No existe el recurso.' })
    return resource
  },
  async fetchLastChange() { return null },
}
