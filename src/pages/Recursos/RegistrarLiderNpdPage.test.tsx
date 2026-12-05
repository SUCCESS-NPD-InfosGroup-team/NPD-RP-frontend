import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { RegistrarLiderNpdPage } from './RegistrarLiderNpdPage'
import { getResourcesApi, type ResourcesApi } from '../../services/resources'

vi.mock('../../services/resources', () => ({ getResourcesApi: vi.fn() }))

describe('RegistrarLiderNpdPage (SCRUM-242)', () => {
  it('shows step 2 for an NPD lead and goes back to the roster on cancel', async () => {
    vi.mocked(getResourcesApi).mockResolvedValue({ getCatalogs: vi.fn().mockResolvedValue({}) } as unknown as ResourcesApi)
    render(
      <MemoryRouter initialEntries={['/recursos/nuevo/lider-npd']}>
        <Routes>
          <Route path="/recursos/nuevo/lider-npd" element={<RegistrarLiderNpdPage />} />
          <Route path="/recursos" element={<p>Roster</p>} />
        </Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Registrar Líder NPD' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Pasos' })).toHaveTextContent('1 · Proyecto2 · Datos del Líder NPD')
    expect(screen.getByText('Líder NPD, sin proyecto')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(await screen.findByText('Roster')).toBeInTheDocument()
  })
})
