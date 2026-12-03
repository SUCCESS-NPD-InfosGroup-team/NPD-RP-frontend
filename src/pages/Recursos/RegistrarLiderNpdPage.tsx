import { Link, useNavigate } from 'react-router-dom'
import { RegisterNpdLeadForm } from '../../components/recursos/RegisterNpdLeadForm'
import { NPD_LEAD_STEPS } from '../../components/recursos/registerProject'
import { Stepper } from '../../components/ui/Stepper'
import { ChevRightIcon } from '../../components/icons'
import '../../components/recursos/RegisterResourcePage.css'

/**
 * /recursos/nuevo/lider-npd (SCRUM-242, HU-01 CA-16): step 2 of «Registrar recurso» when step 1
 * chose «Registrar Líder NPD». Only the Operations administrator gets here (see AccessGuard).
 */
export function RegistrarLiderNpdPage() {
  const navigate = useNavigate()
  const backToRoster = () => navigate('/recursos')

  return (
    <div className="resource-form" style={{ padding: '20px' }}>
      <nav className="resource-form__breadcrumb" aria-label="Ruta">
        <Link to="/recursos">Recursos</Link>
        <ChevRightIcon />
        <span aria-current="page">Registrar Líder NPD</span>
      </nav>
      <h1 className="page-heading">Registrar Líder NPD</h1>
      <Stepper steps={NPD_LEAD_STEPS} current={1} />
      <p className="resource-form__intro">
        Se registra como <strong>Líder NPD, sin proyecto</strong>. Los campos con{' '}
        <span className="resource-form__required">*</span> son obligatorios.
      </p>
      <RegisterNpdLeadForm onSaved={backToRoster} onCancel={backToRoster} />
    </div>
  )
}
