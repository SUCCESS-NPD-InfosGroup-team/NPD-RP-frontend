import { NoticeSettings } from '../../components/avisos/NoticeSettings'

/** «Avisos por correo» (SCRUM-59): cuándo se envía cada aviso y quién no debe recibirlo. */
export function AvisosPage() {
  return (
    <section className="screen avisos-page">
      <header className="avisos-page__header">
        <div>
          <h1>Avisos por correo</h1>
          <p>
            Configura cuándo se envía cada aviso y quién no debe recibirlo. El contenido del correo es fijo. Los
            cambios aplican a los próximos envíos sin un nuevo despliegue.
          </p>
        </div>
      </header>
      <NoticeSettings />
    </section>
  )
}
