import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NewProjectModal } from './NewProjectModal'
import { getProjectsApi } from '../../services/projects'

vi.mock('../../services/projects', () => ({
  getProjectsApi: vi.fn(),
}))

describe('NewProjectModal', () => {
  it('validates required fields and creates a project', async () => {
    const createProject = vi.fn().mockResolvedValue({ id: 'project-2' })
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject,
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    const onCreated = vi.fn()
    render(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={onCreated} onClose={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    expect(screen.getByRole('alert')).toHaveTextContent('No se creó el proyecto. Corrige el campo marcado.')
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Nuevo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    await waitFor(() => expect(createProject).toHaveBeenCalledWith({ clientId: 'client-1', name: 'Nuevo', contractEnd: undefined }))
    expect(onCreated).toHaveBeenCalledOnce()
  })

  it('shows a permission error from the API', async () => {
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject: vi.fn().mockRejectedValue({ status: 403, message: 'Forbidden' }),
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    render(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Nuevo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No se creó el proyecto. Corrige el campo marcado.')
    expect(screen.getByText('No tienes permisos para crear proyectos.')).toBeInTheDocument()
  })

  it('validates and converts the contract end date', async () => {
    const createProject = vi.fn().mockResolvedValue({ id: 'project-3' })
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject,
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    render(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Fechas' } })
    fireEvent.change(screen.getByLabelText('Fin de contrato con el cliente'), { target: { value: '31/02/2027' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    expect(screen.getAllByText('Usa una fecha válida en formato dd/mm/aaaa.')).not.toHaveLength(0)
    fireEvent.change(screen.getByLabelText('Fin de contrato con el cliente'), { target: { value: '31032027' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    await waitFor(() => expect(createProject).toHaveBeenCalledWith({ clientId: 'client-1', name: 'Fechas', contractEnd: '2027-03-31' }))
  })

  it('shows the duplicate project problem detail and closes from the cancel action', async () => {
    const onClose = vi.fn()
    const onDuplicateProject = vi.fn()
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject: vi.fn().mockRejectedValue({
        code: 'PROJECT_NAME_TAKEN',
        detail: 'El cliente Aurora ya tiene un proyecto llamado Atlas.',
        existingProjectId: 1,
        message: 'Duplicate',
      }),
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    render(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={onClose} onDuplicateProject={onDuplicateProject} />)
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Atlas' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    expect(await screen.findByText('El cliente Aurora ya tiene un proyecto llamado Atlas.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Abrir/ })).not.toBeInTheDocument()
    expect(onDuplicateProject).toHaveBeenCalledWith('1')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('creates a new internal client and returns the add-members intent', async () => {
    const createProject = vi.fn().mockResolvedValue({ id: 'project-4' })
    const onCreated = vi.fn()
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject,
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    render(<NewProjectModal open clients={[]} onCreated={onCreated} onClose={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: '__new__' } })
    fireEvent.change(screen.getByLabelText('Nombre del cliente *'), { target: { value: 'Tigo' } })
    fireEvent.click(screen.getByLabelText('Cliente interno'))
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Tigo QA' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear proyecto' }))
    await waitFor(() => expect(createProject).toHaveBeenCalledWith({
      clientId: undefined,
      newClient: { name: 'Tigo', isInternal: true },
      name: 'Tigo QA',
      contractEnd: undefined,
    }))
    expect(onCreated).toHaveBeenCalledWith({ id: 'project-4' })
  })

  it('hides the add-members action when the caller does not opt in', () => {
    render(<NewProjectModal open clients={[]} onCreated={vi.fn()} onClose={vi.fn()} />)

    expect(screen.queryByRole('button', { name: 'Crear y agregar colaboradores' })).not.toBeInTheDocument()
  })

  it('creates a project and requests collaborator assignment only after success', async () => {
    const project = { id: 'project-5' }
    const createProject = vi.fn().mockResolvedValue(project)
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject,
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    const onCreated = vi.fn()
    const onCreatedWithCollaborators = vi.fn()
    render(
      <NewProjectModal
        open
        clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]}
        onCreated={onCreated}
        onCreatedWithCollaborators={onCreatedWithCollaborators}
        onClose={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Nuevo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear y agregar colaboradores' }))

    await waitFor(() => expect(onCreatedWithCollaborators).toHaveBeenCalledWith(project))
    expect(onCreated).toHaveBeenCalledWith(project)
  })

  it('keeps the modal open and does not request assignment when creation fails', async () => {
    vi.mocked(getProjectsApi).mockResolvedValue({
      createProject: vi.fn().mockRejectedValue(new Error('offline')),
      listProjects: vi.fn(),
      listClients: vi.fn(),
      listClientProjects: vi.fn(),
    })
    const onCreatedWithCollaborators = vi.fn()
    render(
      <NewProjectModal
        open
        clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]}
        onCreated={vi.fn()}
        onCreatedWithCollaborators={onCreatedWithCollaborators}
        onClose={vi.fn()}
      />,
    )
    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Nuevo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear y agregar colaboradores' }))

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(onCreatedWithCollaborators).not.toHaveBeenCalled()
  })

  it('resets the form when closed and reopened', () => {
    const onClose = vi.fn()
    const view = render(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={onClose} />)

    fireEvent.change(screen.getByLabelText('Cliente *'), { target: { value: 'client-1' } })
    fireEvent.change(screen.getByLabelText('Nombre del proyecto *'), { target: { value: 'Proyecto temporal' } })
    fireEvent.change(screen.getByLabelText('Fin de contrato con el cliente'), { target: { value: '31122026' } })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledOnce()

    view.rerender(<NewProjectModal open={false} clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={onClose} />)
    view.rerender(<NewProjectModal open clients={[{ id: 'client-1', name: 'Aurora', isInternal: false, active: true }]} onCreated={vi.fn()} onClose={onClose} />)

    expect(screen.getByLabelText('Cliente *')).toHaveValue('')
    expect(screen.getByLabelText('Nombre del proyecto *')).toHaveValue('')
    expect(screen.getByLabelText('Fin de contrato con el cliente')).toHaveValue('')
  })
})
