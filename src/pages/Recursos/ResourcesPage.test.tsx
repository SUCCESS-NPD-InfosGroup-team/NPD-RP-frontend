import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ResourcesPage } from './ResourcesPage';
import { countNpdLeads, searchAllRecursos, searchRecursos } from '../../services/api';
import { bulkAssignmentApi } from '../../services/bulkAssignment.api';
import type { BulkAssignmentResponse } from '../../services/bulkAssignment.types';
import { getProjectsApi, type ProjectsApi } from '../../services/projects';
import { getResourcesApi, type ResourcesApi } from '../../services/resources';
import { buildResource, buildResourceSearchResponse, resourceSearchResponse } from '../../test/fixtures/resourceSearch';
import type { ResourceSearchResponse } from '../../types';

vi.mock('../../services/api', () => ({ searchRecursos: vi.fn(), searchAllRecursos: vi.fn(), countNpdLeads: vi.fn() }));
vi.mock('../../services/bulkAssignment.api', () => ({
  bulkAssignmentApi: { assignMembers: vi.fn(), removeMembers: vi.fn() },
  BulkAssignmentApiError: class extends Error {
    readonly status = 500;
    readonly code = 'API_ERROR';
    readonly problem = undefined;
  },
}));
vi.mock('../../services/projects', () => ({ getProjectsApi: vi.fn() }));
vi.mock('../../services/resources', () => ({ getResourcesApi: vi.fn() }));

const arrivals = vi.hoisted(() => ({ getStrip: vi.fn() }));
const xlsx = vi.hoisted(() => ({
  json_to_sheet: vi.fn(() => ({})),
  book_new: vi.fn(() => ({})),
  book_append_sheet: vi.fn(),
  write: vi.fn(() => new ArrayBuffer(1)),
}));
const saveAs = vi.hoisted(() => vi.fn());
vi.mock('xlsx', () => ({ utils: xlsx, write: xlsx.write }));
vi.mock('file-saver', () => ({ saveAs }));

vi.mock('../../services/arrivals', () => ({
  getArrivalsApi: () => Promise.resolve({ getStrip: arrivals.getStrip }),
}));

const auth = vi.hoisted(() => ({ isAdmin: true }));
vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({
    roles: [auth.isAdmin ? 'operations-administrator' : 'guest'],
  }),
}));

vi.mock('../../components/recursos/ResourceDetailDrawer', () => ({
  ResourceDetailDrawer: ({ onClose, onEdit, resource }: { onClose: () => void; onEdit: (resource: unknown) => void; resource: { id: string } }) => (
    <div role="dialog">
      <output data-testid="selected-resource-id">{resource.id}</output>
      <button onClick={onClose}>Cerrar detalle del recurso</button>
      <button onClick={() => onEdit(resource)}>Editar registro</button>
    </div>
  ),
}));

const mockedSearch = vi.mocked(searchRecursos);
const mockedSearchAll = vi.mocked(searchAllRecursos);
let listClients: ReturnType<typeof vi.fn>;
let listClientProjects: ReturnType<typeof vi.fn>;
const mockedAssignMembers = vi.mocked(bulkAssignmentApi.assignMembers);
const mockedRemoveMembers = vi.mocked(bulkAssignmentApi.removeMembers);
const selectionCountMatcher = (_content: string, element: Element | null) =>
  element?.classList.contains('resource-selection-bar__count') ?? false;
const assignmentResult: BulkAssignmentResponse = {
  project: { id: 41, name: 'DEYEL' },
  assigned: 1,
  added: 0,
  moved: 1,
  members: [{
    id: 1,
    name: 'Ana Torres',
    previousProject: { id: 1, name: 'DEYEL' },
    endDate: '2026-12-31',
    indefinite: false,
    version: 4,
  }],
};

beforeEach(() => {
  auth.isAdmin = true;
  arrivals.getStrip.mockReset().mockResolvedValue({ windowDays: 30, total: 3, nearest: [] });
  mockedSearch.mockReset().mockResolvedValue(resourceSearchResponse);
  mockedSearchAll.mockReset().mockResolvedValue(resourceSearchResponse.items);
  vi.mocked(countNpdLeads).mockReset().mockResolvedValue(0);
  mockedAssignMembers.mockReset().mockResolvedValue(assignmentResult);
  mockedRemoveMembers.mockReset().mockResolvedValue({
    project: { id: 1, name: 'DEYEL' },
    removed: 1,
    members: [{ id: 1, name: 'Ana Torres', version: 4 }],
  });
  saveAs.mockReset();
  xlsx.json_to_sheet.mockClear();
  listClients = vi.fn().mockResolvedValue([{ id: '3', name: 'BANESCO', isInternal: false, active: true }]);
  listClientProjects = vi.fn().mockResolvedValue([{ id: '41', name: 'DEYEL', teamSize: 8, contractEndDate: null }]);
  vi.mocked(getProjectsApi).mockResolvedValue({ listClients, listClientProjects } as unknown as ProjectsApi);
  vi.mocked(getResourcesApi).mockResolvedValue({
    getNpdLeads: vi.fn().mockResolvedValue([{ id: 755, name: 'Lorena Batista' }]),
    getClientRoles: vi.fn().mockResolvedValue([{ id: 7, name: 'QA Funcional' }]),
    getCatalogs: vi.fn().mockResolvedValue({
      jobTitles: [],
      positions: [],
      businessUnits: [],
      workModes: [],
      genders: [],
      talentReviews: [],
      clientRoles: [{ id: 7, name: 'QA' }],
      equipment: [],
      terminationReasons: [],
      npdLeads: [{ id: 1, name: 'Lorena' }],
      statuses: [],
    }),
  } as unknown as ResourcesApi);
});

const renderPage = (path: string | { pathname: string; state: unknown } = '/recursos') => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/recursos" element={<ResourcesPage />} />
      <Route path="/recursos/:id/editar" element={<h1>Pantalla de edición</h1>} />
    </Routes>
  </MemoryRouter>
);

const lastFilters = () => mockedSearch.mock.calls.at(-1)![0];
const lastPage = () => mockedSearch.mock.calls.at(-1)![1];

describe('ResourcesPage (HU-03)', () => {
  it('debe renderizar la página sin errores', async () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Recursos' })).toBeInTheDocument();
    expect(await screen.findByText('#1045')).toBeInTheDocument();
  });

  it('shows the upcoming events strip instead of fixed numbers (HU-06 CA-01)', async () => {
    renderPage();
    expect(await screen.findByRole('link', { name: /Ver los 3 eventos/ })).toHaveAttribute('href', '/arribos-proximos');
    expect(screen.queryByText('Fin de contrato ≤ 7 días')).not.toBeInTheDocument();
    expect(screen.queryByText('Colaboradores sin proyecto')).not.toBeInTheDocument();
  });

  it('reopens the selected resource when returning from its history', async () => {
    renderPage({
      pathname: '/recursos',
      state: {
        resource: {
          id: '7',
          nEmpleado: '#1045',
          nombre: 'Ana Torres',
          rol: 'QA Funcional',
          cliente: 'BANESCO',
          proyecto: 'DEYEL',
          liderNPD: 'Lorena Batista',
          nivel: 'N3',
          estado: 'Activo',
          fechaInicio: '2026-01-01',
          fechaFin: '2026-12-31',
        },
      },
    });

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('selected-resource-id')).toHaveTextContent('7');
  });

  it('opens the detail drawer from the table row and timeline row', async () => {
    renderPage();

    fireEvent.click(await screen.findByText('#1045'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle del recurso' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ver detalle de Ana Torres' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('opens the detail drawer from a resource card in the arrivals strip', async () => {
    arrivals.getStrip.mockResolvedValue({
      windowDays: 30,
      total: 1,
      nearest: [{
        id: 'PROBATION_END-1',
        type: 'PROBATION_END',
        date: '2026-11-25',
        daysRemaining: 11,
        resource: { id: '2', employeeNumber: '1078', name: 'Iván Castrellón', clientRole: 'QA Funcional' },
        resourceCount: 1,
        client: 'TIGO',
        project: 'Portal',
        leader: 'Abdiel',
        notice: { status: 'NONE', audience: null, stage: null, date: null },
      }],
    });
    renderPage();

    fireEvent.click(await screen.findByRole('button', { name: /Fin de probatoria: Iván Castrellón/ }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('selects a row with its checkbox without opening the detail drawer', async () => {
    renderPage();

    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    expect(screen.getByText(selectionCountMatcher)).toHaveTextContent('1 seleccionado');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hides "Registrar recurso" from roles that cannot register', async () => {
    auth.isAdmin = false;
    renderPage();
    await screen.findByText('#1045');
    expect(screen.queryByRole('button', { name: /Registrar recurso/ })).not.toBeInTheDocument();
  });
});

describe('ResourcesPage · BUG-01 real search API', () => {
  it('starts on page 1 with active resources and no situation filter', async () => {
    renderPage();
    await screen.findByText('#1045');
    expect(mockedSearch).toHaveBeenCalledWith(expect.objectContaining({ estado: 'Activo', situacion: 'Todos', nivel: '' }), 1, 25);
  });

  it('opens filtered by the NPD lead of «Ver sus colaboradores» and offers the Líder NPD situation (SCRUM-242)', async () => {
    renderPage('/recursos?liderNPD=755');
    await screen.findByText('#1045');
    expect(mockedSearch).toHaveBeenCalledWith(expect.objectContaining({ liderNPD: '755' }), 1, 25);
    expect(screen.getByRole('option', { name: 'Líder NPD' })).toHaveValue('LIDER_NPD');
  });

  it('loads the filter options from the API', async () => {
    renderPage();
    expect(await screen.findByRole('option', { name: 'BANESCO' })).toHaveValue('3');
    expect(screen.getByRole('option', { name: 'Lorena Batista' })).toHaveValue('755');
    expect(screen.getByRole('option', { name: 'QA Funcional' })).toHaveValue('7');
  });

  it('sends the situation, role, level and leader filters to the API', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'QA Funcional' });

    fireEvent.change(screen.getByLabelText('Situación'), { target: { value: 'SIN_PROYECTO' } });
    fireEvent.change(screen.getByLabelText('Rol'), { target: { value: '7' } });
    fireEvent.change(screen.getByLabelText('Nivel'), { target: { value: 'N3x' } });
    fireEvent.change(screen.getByLabelText('Líder NPD'), { target: { value: '755' } });

    await waitFor(() => expect(lastFilters()).toMatchObject({ situacion: 'SIN_PROYECTO', rol: '7', nivel: '3', liderNPD: '755' }));
  });

  it('loads the projects of the chosen client and resets the project when the client changes', async () => {
    renderPage();
    await screen.findByRole('option', { name: 'BANESCO' });
    expect(screen.getByLabelText('Proyecto')).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Elige un cliente primero' })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: '3' } });
    expect(await screen.findByRole('option', { name: 'DEYEL' })).toBeInTheDocument();
    expect(screen.getByLabelText('Proyecto')).toBeEnabled();
    expect(listClientProjects).toHaveBeenCalledWith('3');
    fireEvent.change(screen.getByLabelText('Proyecto'), { target: { value: '41' } });
    await waitFor(() => expect(lastFilters()).toMatchObject({ cliente: '3', proyecto: '41' }));

    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: 'Todos' } });
    await waitFor(() => expect(lastFilters()).toMatchObject({ cliente: 'Todos', proyecto: 'Todos' }));
    expect(screen.queryByRole('option', { name: 'DEYEL' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Proyecto')).toBeDisabled();
  });

  it('includes inactive resources when the checkbox is marked', async () => {
    renderPage();
    await screen.findByText('#1045');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir inactivos' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ estado: 'Todos' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Incluir inactivos' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ estado: 'Activo' }));
  });

  it('paginates with the totals of the API and goes back to page 1 on a new filter', async () => {
    const items = Array.from({ length: 25 }, (_, index) => buildResource({ id: index + 1, employeeNumber: String(2000 + index), name: `Persona ${index + 1}` }));
    mockedSearch.mockResolvedValue(buildResourceSearchResponse(items, { totalElements: 60, totalPages: 3 }));
    renderPage();

    const pageRanges = await screen.findAllByText('1–25 de 60 colaboradores');
    expect(pageRanges).toHaveLength(2);
    pageRanges.forEach((el) => expect(el).toBeInTheDocument());
    expect(screen.getByText('60 colaboradores, 25 por página.')).toBeInTheDocument();

    const prevButtons = screen.getAllByRole('button', { name: 'Página anterior' });
    expect(prevButtons).toHaveLength(2);
    prevButtons.forEach((btn) => expect(btn).toBeDisabled());

    const nextButtons = screen.getAllByRole('button', { name: 'Página siguiente' });
    expect(nextButtons).toHaveLength(2);
    fireEvent.click(nextButtons[0]);

    await waitFor(() => expect(lastPage()).toBe(2));
    const page2Ranges = await screen.findAllByText('26–50 de 60 colaboradores');
    expect(page2Ranges).toHaveLength(2);
    expect(screen.getAllByText('Página 2 de 3')).toHaveLength(2);

    fireEvent.click(screen.getAllByRole('button', { name: 'Página anterior' })[0]);
    await waitFor(() => expect(lastPage()).toBe(1));

    fireEvent.click(screen.getAllByRole('button', { name: 'Página siguiente' })[0]);
    await waitFor(() => expect(lastPage()).toBe(2));
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'zuniga' } });
    await waitFor(() => expect(lastPage()).toBe(1));
    expect(lastFilters()).toMatchObject({ search: 'zuniga' });

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ search: '' }));
  }, 15000);

  it('groups by client, «Sin proyecto» and «No especificado», with no bar when there is no project', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      buildResource({ id: 1, name: 'Con proyecto' }),
      buildResource({ id: 2, name: 'Sin asignar', client: null, project: null, projectActive: null, assignmentStart: null, assignmentEnd: null, level: null }),
      buildResource({ id: 3, name: 'Importado', projectActive: false, indefinite: true, assignmentEnd: null }),
    ]));
    renderPage();

    expect(await screen.findByText('Con proyecto')).toBeInTheDocument();
    expect(screen.getAllByText('BANESCO').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sin proyecto').length).toBeGreaterThan(0);
    expect(screen.getAllByText('No especificado').length).toBeGreaterThan(0);
    expect(screen.getByText('—')).toBeInTheDocument();
    const withoutProject = screen.getByRole('button', { name: 'Ver detalle de Sin asignar' });
    expect(withoutProject.parentElement!.querySelectorAll('span[style*="position: absolute"]')).toHaveLength(0);
    const indefinite = screen.getByRole('button', { name: 'Ver detalle de Importado' });
    expect(indefinite.parentElement!.querySelectorAll('span[style*="position: absolute"]')).toHaveLength(1);
  });

  it('puts NPD leads without project in their own group and counts them apart (SCRUM-242, CA-17)', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      buildResource({ id: 2, name: 'Sin asignar', client: null, project: null, projectActive: null, assignmentStart: null, assignmentEnd: null }),
      buildResource({ id: 9, name: 'Noel Vega', client: null, project: null, projectActive: null, assignmentStart: null, assignmentEnd: null, npdLead: true }),
    ]));
    vi.mocked(countNpdLeads).mockResolvedValue(1);
    renderPage();

    expect(await screen.findByText(/y 1 líder NPD, 25 por página/)).toBeInTheDocument();
    expect(screen.getAllByText('Líderes NPD').length).toBeGreaterThan(0);
    expect(screen.getByText('1 líder NPD')).toBeInTheDocument();
    expect(screen.getByText(/no cuentan como colaboradores/)).toBeInTheDocument();
    expect(screen.getAllByText('1 colaborador').length).toBeGreaterThan(0);
  });

  it('after unmarking an NPD lead, says so and opens their collaborators (SCRUM-242, HU-02 CA-12)', async () => {
    renderPage({ pathname: '/recursos', state: { npdLeadUnmarked: { id: 755, name: 'Lorena Batista', collaborators: 6 } } });
    await screen.findByText('#1045');
    expect(screen.getByText(/Lorena Batista ya no es líder NPD. Sus 6 colaboradores/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver sus colaboradores' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ liderNPD: '755' }));
    expect(screen.queryByText(/ya no es líder NPD/)).not.toBeInTheDocument();
  });

  it('closes the notice of an unmarked NPD lead', async () => {
    renderPage({ pathname: '/recursos', state: { npdLeadUnmarked: { id: 755, name: 'Lorena Batista', collaborators: 1 } } });
    expect(await screen.findByText(/Sus 1 colaborador deben/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar aviso' }));
    expect(screen.queryByText(/ya no es líder NPD/)).not.toBeInTheDocument();
  });

  it('explains the blue diamond of the roster on hover: the end of the probation period', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.setSystemTime(new Date('2026-12-14T12:00:00'));
      mockedSearch.mockResolvedValue(buildResourceSearchResponse([
        buildResource({ id: 1, name: 'En prueba', hireDate: '2026-09-01', probationEndDate: '2026-11-30' }),
      ]));
      renderPage();
      await screen.findByText('En prueba');

      const diamond = screen.getByTitle('Fin del periodo de prueba (día 90): 30 nov');
      expect(diamond).toHaveStyle({ pointerEvents: 'auto' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows on the blue diamond how many days of probation are left while it has not ended (SCRUM-310)', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.setSystemTime(new Date('2026-12-14T12:00:00'));
      mockedSearch.mockResolvedValue(buildResourceSearchResponse([
        buildResource({ id: 1, name: 'Faltan veinte', hireDate: '2026-10-05', probationEndDate: '2027-01-03' }),
        buildResource({ id: 2, name: 'Falta uno', hireDate: '2026-09-17', probationEndDate: '2026-12-15' }),
        buildResource({ id: 3, name: 'Termina hoy', hireDate: '2026-09-16', probationEndDate: '2026-12-14' }),
      ]));
      renderPage();
      await screen.findByText('Faltan veinte');

      expect(screen.getByTitle('Fin del periodo de prueba (día 90): 3 ene · Quedan 20 días')).toBeInTheDocument();
      expect(screen.getByTitle('Fin del periodo de prueba (día 90): 15 dic · Quedan 1 día')).toBeInTheDocument();
      expect(screen.getByTitle('Fin del periodo de prueba (día 90): 14 dic · Termina hoy')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('ignores a slow response of an older search that arrives after the current one', async () => {
    let releaseOld: (value: ResourceSearchResponse) => void = () => undefined;
    const oldSearch = new Promise<ResourceSearchResponse>((resolve) => { releaseOld = resolve; });
    const current = buildResourceSearchResponse([buildResource({ id: 9, name: 'Ana Zúñiga' })], { totalElements: 1, totalPages: 1 });
    mockedSearch.mockImplementation((filters) => (filters.search === 'zuniga' ? Promise.resolve(current) : oldSearch));
    renderPage();

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'zuniga' } });
    expect(await screen.findByText('Ana Zúñiga')).toBeInTheDocument();

    releaseOld(buildResourceSearchResponse(
      Array.from({ length: 3 }, (_, index) => buildResource({ id: 100 + index, name: `Vieja ${index}` })),
      { totalElements: 130, totalPages: 6 },
    ));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByText('Ana Zúñiga')).toBeInTheDocument();
    expect(screen.queryByText('Vieja 0')).not.toBeInTheDocument();
    expect(screen.getByText('1 colaborador, 25 por página.')).toBeInTheDocument();
  });

  it('says so when nobody matches the filters', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([], { totalPages: 0 }));
    renderPage();
    expect(await screen.findByText('Ningún colaborador cumple los filtros.')).toBeInTheDocument();
    const emptyRanges = screen.getAllByText('0 de 0 colaboradores');
    expect(emptyRanges).toHaveLength(2);
    emptyRanges.forEach((el) => expect(el).toBeInTheDocument());
  });
});

describe('ResourcesPage · BUG-02 visible errors', () => {
  it('shows the error with a retry instead of sample people', async () => {
    mockedSearch.mockRejectedValueOnce(new Error('500')).mockResolvedValue(resourceSearchResponse);
    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudieron cargar los recursos.');
    expect(alert).not.toHaveTextContent('datos de prueba');
    expect(screen.queryByText('Ana Torres')).not.toBeInTheDocument();

    fireEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('#1045')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('warns when the filter options cannot be loaded and retries them', async () => {
    listClients.mockRejectedValueOnce(new Error('500'));
    renderPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No se pudieron cargar las opciones de los filtros.');
    fireEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('option', { name: 'BANESCO' })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('warns when the projects of a client cannot be loaded', async () => {
    listClientProjects.mockRejectedValueOnce(new Error('500'));
    renderPage();
    await screen.findByRole('option', { name: 'BANESCO' });

    fireEvent.change(screen.getByLabelText('Cliente'), { target: { value: '3' } });
    expect(await screen.findByText(/No se pudieron cargar las opciones de los filtros/)).toBeInTheDocument();
  });
});

describe('ResourcesPage · BUG-06 export', () => {
  it('exports every resource that matches the active filters, not just the page on screen', async () => {
    const all = [buildResource({ id: 1 }), buildResource({ id: 2, employeeNumber: '1046', name: 'Michelle Peña' })];
    mockedSearchAll.mockResolvedValue(all);
    renderPage();
    await screen.findByText('#1045');
    fireEvent.change(screen.getByLabelText('Situación'), { target: { value: 'ASIGNADO' } });

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));

    await waitFor(() => expect(saveAs).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^Recursos_\d{4}-\d{2}-\d{2}\.xlsx$/)));
    expect(mockedSearchAll).toHaveBeenCalledWith(expect.objectContaining({ situacion: 'ASIGNADO' }));
    expect(xlsx.json_to_sheet).toHaveBeenCalledWith([
      expect.objectContaining({ 'N° Empleado': '1045', Estado: 'Activo' }),
      expect.objectContaining({ 'N° Empleado': '1046', Nombre: 'Michelle Peña' }),
    ]);
    expect(screen.getByRole('button', { name: 'Exportar' })).toBeEnabled();
  });

  it('shows an error banner instead of an alert() when the export fails', async () => {
    mockedSearchAll.mockRejectedValue(new Error('500'));
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
    renderPage();
    await screen.findByText('#1045');

    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));

    expect(await screen.findByText(/No se pudo exportar/)).toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(saveAs).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });
});

describe('ResourcesPage · BUG-03 edit', () => {
  it('opens the full edit form for the chosen resource', async () => {
    renderPage();
    fireEvent.click(await screen.findByText('#1045'));

    fireEvent.click(screen.getByRole('button', { name: 'Editar registro' }));

    expect(await screen.findByRole('heading', { name: 'Pantalla de edición' })).toBeInTheDocument();
  });

  describe('ResourcesPage · BUG-28 empty state on search', () => {
  it('shows the search empty state with both actions and clears search or all filters', async () => {
    mockedSearch.mockImplementation((filters) =>
      Promise.resolve(
        filters.search === 'xyzqwe'
          ? buildResourceSearchResponse([], { totalElements: 0, totalPages: 0 })
          : resourceSearchResponse
      )
    );

    renderPage();
    await screen.findByText('#1045');

    fireEvent.change(screen.getByLabelText('Situación'), { target: { value: 'ASIGNADO' } });
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'xyzqwe' } });

    expect(await screen.findByText('Ningún recurso coincide con «xyzqwe»')).toBeInTheDocument();
    const searchEmptyRanges = screen.getAllByText('0 de 0 colaboradores');
    expect(searchEmptyRanges).toHaveLength(2);
    searchEmptyRanges.forEach((el) => expect(el).toBeInTheDocument());

    const clearSearchBtn = screen.getByRole('button', { name: 'Limpiar búsqueda' });
    const resetAllBtn = screen.getByRole('button', { name: 'Quitar todos los filtros' });
    expect(clearSearchBtn).toBeInTheDocument();
    expect(resetAllBtn).toBeInTheDocument();

    // Probar "Limpiar búsqueda" (mantiene los demás filtros activos)
    fireEvent.click(clearSearchBtn);
    await waitFor(() => expect(lastFilters()).toMatchObject({ search: '', situacion: 'ASIGNADO' }));

    // Volver a buscar sin resultados y probar "Quitar todos los filtros"
    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'xyzqwe' } });
    expect(await screen.findByText('Ningún recurso coincide con «xyzqwe»')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar todos los filtros' }));
    await waitFor(() => expect(lastFilters()).toMatchObject({ search: '', situacion: 'Todos' }));
  });

  describe('ResourcesPage · BUG-32 Roster / Tabla view selector', () => {
  it('switches between Roster and Tabla views, keeps active filters, renders sticky column and opens detail drawer', async () => {
    renderPage();
    await screen.findByText('#1045');

    expect(screen.getByText('SEP 26')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tabla' }));

    expect(screen.queryByText('SEP 26')).not.toBeInTheDocument();
    expect(screen.getByText('22 columnas')).toBeInTheDocument();
    const collaboratorHeader = screen.getByRole('columnheader', { name: 'Colaborador' });
    expect(collaboratorHeader).toHaveStyle({ position: 'sticky' });
    expect(screen.getByText('Estado: Activo')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Ana Torres'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle del recurso' }));

    fireEvent.click(screen.getByRole('button', { name: 'Roster' }));
    expect(screen.getByText('SEP 26')).toBeInTheDocument();
  });

  it('fills Correo, Perfil / Cargo and Modalidad from the roster and shows «—» in % Asig.', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      buildResource({ email: 'ana.torres@infosgroup.com', positionName: 'Analista QA', workModeName: 'Remoto' }),
      buildResource({ id: 2, employeeNumber: '1052', name: 'Luis Barría', email: null, positionName: null, workModeName: null }),
    ]));
    renderPage();
    await screen.findByText('#1045');

    fireEvent.click(screen.getByRole('button', { name: 'Tabla' }));

    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    const cellOf = (name: string, column: string) =>
      within(screen.getByText(name).closest('tr') as HTMLElement).getAllByRole('cell')[headers.indexOf(column)];

    expect(cellOf('Ana Torres', 'Correo')).toHaveTextContent('ana.torres@infosgroup.com');
    expect(cellOf('Ana Torres', 'Perfil / Cargo')).toHaveTextContent('Analista QA');
    expect(cellOf('Ana Torres', 'Modalidad')).toHaveTextContent('Remoto');
    expect(cellOf('Ana Torres', '% Asig.')).toHaveTextContent('—');
    expect(cellOf('Luis Barría', 'Correo')).toHaveTextContent('—');
    expect(cellOf('Luis Barría', 'Perfil / Cargo')).toHaveTextContent('—');
    expect(cellOf('Luis Barría', 'Modalidad')).toHaveTextContent('—');
  });

  describe('ResourcesPage · BUG-36 bulk selection bar & role visibility', () => {
  it('shows the Figma action icons, exports selected rows, and clears selection with the close button', async () => {
    renderPage();
    await screen.findByText('#1045');

    const rowCheckbox = screen.getByRole('checkbox', { name: /Seleccionar Ana Torres/i });
    fireEvent.click(rowCheckbox);

    expect(screen.getByText(selectionCountMatcher)).toHaveTextContent('1 seleccionado');
    expect(screen.getByRole('button', { name: 'Asignar a proyecto' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Quitar de proyecto' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Exportar selección' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Cerrar selección' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Exportar selección' }));
    await waitFor(() =>
      expect(saveAs).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^Recursos_\d{4}-\d{2}-\d{2}\.xlsx$/))
    );
    expect(xlsx.json_to_sheet).toHaveBeenCalledWith([
      expect.objectContaining({ 'N° Empleado': '1045', Nombre: 'Ana Torres' }),
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar selección' }));
    expect(screen.queryByText(selectionCountMatcher)).not.toBeInTheDocument();
  });

  it('closes the assignment panel and shows the result notice after success', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    fireEvent.click(screen.getByRole('button', { name: 'Asignar a proyecto' }));

    await screen.findByRole('dialog', { name: 'Asignar a proyecto' });
    fireEvent.click(screen.getByRole('radio', { name: /DEYEL/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByRole('region', { name: 'Datos de la asignación' });
    await screen.findAllByRole('option', { name: 'Lorena' });
    fireEvent.click(screen.getByRole('button', { name: 'Asignar 1' }));

    expect(await screen.findByText('1 a DEYEL · 1 cambia de proyecto')).toBeInTheDocument();
    expect(mockedAssignMembers).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Asignar a proyecto' })).not.toBeInTheDocument();
    expect(screen.queryByText(selectionCountMatcher)).not.toBeInTheDocument();
  });

  it('confirms before removing selected collaborators and refreshes the resources list', async () => {
    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de proyecto' }));

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a Ana Torres del proyecto?' });
    expect(within(dialog).getByText('Ana Torres · BANESCO · DEYEL')).toBeInTheDocument();
    expect(mockedRemoveMembers).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar del proyecto' }));

    await waitFor(() => expect(mockedRemoveMembers).toHaveBeenCalledWith(1, {
      members: [{ employeeId: 1, version: 3 }],
    }));
    expect(await screen.findByText('El colaborador quedó Sin proyecto.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '¿Quitar a Ana Torres del proyecto?' })).not.toBeInTheDocument();
    expect(screen.queryByText(selectionCountMatcher)).not.toBeInTheDocument();
    expect(mockedSearch).toHaveBeenCalledTimes(2);
  });

  it('uses the single-project confirmation copy for several selected collaborators', async () => {
    const secondResource = buildResource({
      id: 2,
      employeeNumber: '1050',
      name: 'María Díaz',
      version: 4,
    });
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      resourceSearchResponse.items[0],
      secondResource,
    ]));
    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar María Díaz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de proyecto' }));

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a 2 colaboradores del proyecto?' });
    expect(dialog).toHaveTextContent(/Quedarán como Sin proyecto/);
    expect(within(dialog).getByText('Ana Torres · BANESCO · DEYEL')).toBeInTheDocument();
    expect(within(dialog).getByText('María Díaz · BANESCO · DEYEL')).toBeInTheDocument();
  });

  it('notes selected collaborators who already have no project', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      resourceSearchResponse.items[0],
      buildResource({
        id: 2,
        employeeNumber: '1050',
        name: 'Sin asignar',
        projectId: null,
        project: null,
        client: null,
        projectActive: null,
      }),
    ]));
    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar Sin asignar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de proyecto' }));

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a Ana Torres del proyecto?' });
    expect(within(dialog).getByText('1 seleccionado sin proyecto no se modificará.')).toBeInTheDocument();
  });

  it('disables removal when all selected collaborators are already without a project', async () => {
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      buildResource({ projectId: null, project: null, client: null }),
    ]));
    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));

    const removeButton = screen.getByRole('button', { name: 'Quitar de proyecto' });
    expect(removeButton).toBeDisabled();
    expect(removeButton).toHaveAttribute('title', 'Selecciona colaboradores que tengan un proyecto');
    expect(screen.queryByRole('dialog', { name: /¿Quitar a/ })).not.toBeInTheDocument();
  });

  it('reports partial results when a Resources selection spans projects', async () => {
    const secondResource = buildResource({
      id: 2,
      employeeNumber: '1050',
      name: 'María Díaz',
      projectId: 2,
      project: { id: 2, name: 'Portal' },
      client: { id: 2, name: 'COPA' },
      version: 4,
    });
    mockedSearch.mockResolvedValue(buildResourceSearchResponse([
      resourceSearchResponse.items[0],
      secondResource,
    ]));
    mockedRemoveMembers
      .mockResolvedValueOnce({
        project: { id: 1, name: 'DEYEL' },
        removed: 1,
        members: [{ id: 1, name: 'Ana Torres', version: 4 }],
      })
      .mockRejectedValueOnce(new Error('Network error'));

    renderPage();
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Seleccionar Ana Torres' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar María Díaz' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de proyecto' }));

    const dialog = screen.getByRole('dialog', { name: '¿Quitar a 2 colaboradores de sus proyectos?' });
    expect(within(dialog).getByText('Ana Torres · BANESCO · DEYEL')).toBeInTheDocument();
    expect(within(dialog).getByText('María Díaz · COPA · Portal')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar 2 colaboradores' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Se quitaron 1 colaborador de otros proyectos. No se pudo completar la retirada: COPA · Portal: Network error',
    );
    expect(mockedRemoveMembers).toHaveBeenNthCalledWith(1, 1, {
      members: [{ employeeId: 1, version: 3 }],
    });
    expect(mockedRemoveMembers).toHaveBeenNthCalledWith(2, 2, {
      members: [{ employeeId: 2, version: 4 }],
    });
    expect(screen.getByText(selectionCountMatcher)).toHaveTextContent('1 seleccionado');
    expect(within(dialog).queryByText('Ana Torres')).not.toBeInTheDocument();
    expect(within(dialog).getByText('María Díaz · COPA · Portal')).toBeInTheDocument();
  });

  it('hides bulk selection checkboxes for non-admin roles in both Roster and Tabla views', async () => {
    auth.isAdmin = false;
    renderPage();
    await screen.findByText('#1045');

    expect(screen.queryByRole('checkbox', { name: 'Seleccionar todos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Seleccionar Ana Torres/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tabla' }));
    expect(screen.queryByRole('checkbox', { name: 'Seleccionar todos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Seleccionar Ana Torres/i })).not.toBeInTheDocument();
  });

  describe('ResourcesPage · SCRUM-312 timeline legend, bottom pager and remaining-days tooltips', () => {
  it('renders the timeline legend with all status indicators', async () => {
    renderPage();
    await screen.findByText('#1045');

    const legend = screen.getByLabelText('Leyenda del timeline');
    expect(within(legend).getByText('En el proyecto (inicio del proyecto o contratación → fecha final)')).toBeInTheDocument();
    expect(within(legend).getByText('Termina en ≤ 30 días')).toBeInTheDocument();
    expect(within(legend).getByText('Fecha final vencida · pendiente de confirmación')).toBeInTheDocument();
    expect(within(legend).getByText('Avisos a 30 y 15 días')).toBeInTheDocument();
    expect(within(legend).getByText('Día 90 de probatoria')).toBeInTheDocument();
    expect(within(legend).getByText('Vacaciones')).toBeInTheDocument();
  });

  it('paginates using the bottom paginator buttons', async () => {
    const items = Array.from({ length: 25 }, (_, index) =>
      buildResource({ id: index + 1, employeeNumber: String(3000 + index), name: `Colaborador ${index + 1}` }),
    );
    mockedSearch.mockResolvedValue(buildResourceSearchResponse(items, { totalElements: 50, totalPages: 2 }));
    renderPage();

    await screen.findAllByText('1–25 de 50 colaboradores');
    const nextButtons = screen.getAllByRole('button', { name: 'Página siguiente' });
    fireEvent.click(nextButtons[1]);

    await waitFor(() => expect(lastPage()).toBe(2));
    expect(await screen.findAllByText('26–50 de 50 colaboradores')).toHaveLength(2);

    const prevButtons = screen.getAllByRole('button', { name: 'Página anterior' });
    fireEvent.click(prevButtons[1]);
    await waitFor(() => expect(lastPage()).toBe(1));
  });

  it('shows remaining-days tooltips, 30/15-day marks, and expired confirmation badges on timeline bars', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      vi.setSystemTime(new Date('2026-11-10T12:00:00Z'));

      mockedSearch.mockResolvedValue(buildResourceSearchResponse([
        buildResource({
          id: 1,
          name: 'Por vencer pronto',
          assignmentStart: '2026-09-01',
          assignmentEnd: '2026-11-20',
          indefinite: false,
        }),
        buildResource({
          id: 2,
          name: 'Vence hoy',
          assignmentStart: '2026-09-01',
          assignmentEnd: '2026-11-10',
          indefinite: false,
        }),
        buildResource({
          id: 3,
          name: 'Ya vencido',
          assignmentStart: '2026-09-01',
          assignmentEnd: '2026-11-05',
          indefinite: false,
        }),
      ]));

      renderPage();

      expect(await screen.findByText('Por vencer pronto')).toBeInTheDocument();
      expect(screen.getByText('D-10')).toHaveAttribute('title', 'Quedan 10 días de asignación');
      expect(screen.getAllByTitle('Faltan 30d').length).toBeGreaterThan(0);
      expect(screen.getAllByTitle('Faltan 15d').length).toBeGreaterThan(0);

      expect(screen.getByText('D-0')).toHaveAttribute('title', 'Quedan 0 días de asignación (vence hoy)');
      expect(screen.getByText('Venció · confirmar')).toHaveAttribute('title', 'La fecha final venció hace 5 días · pendiente de confirmación');
    } finally {
      vi.useRealTimers();
    }
  });
});
});
});
});
});
