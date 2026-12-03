import { canRegisterResources } from './roleNavigation'
import { EditarRecursoPage, RegistrarRecursoPage } from '../../pages/Recursos/RegistrarRecursoPage'
import { RegistrarLiderNpdPage } from '../../pages/Recursos/RegistrarLiderNpdPage'

export function NoAccess() {
  return (
    <section className="no-access" role="alert">
      <h1>No tienes acceso a esta pantalla</h1>
      <p>Tu perfil no tiene permiso para consultar esta sección.</p>
    </section>
  )
}

/** /recursos/nuevo: solo el Operations administrator puede registrar recursos. */
export function RegisterResourceRoute({ roles }: Readonly<{ roles: readonly string[] }>) {
  return canRegisterResources(roles) ? <RegistrarRecursoPage /> : <NoAccess />
}

/** /recursos/nuevo/lider-npd (SCRUM-242): registering an NPD lead is a registration too. */
export function RegisterNpdLeadRoute({ roles }: Readonly<{ roles: readonly string[] }>) {
  return canRegisterResources(roles) ? <RegistrarLiderNpdPage /> : <NoAccess />
}

/** /recursos/:resourceId/editar: editar también es solo del Operations administrator (HU-02). */
export function EditResourceRoute({ roles }: Readonly<{ roles: readonly string[] }>) {
  return canRegisterResources(roles) ? <EditarRecursoPage /> : <NoAccess />
}
