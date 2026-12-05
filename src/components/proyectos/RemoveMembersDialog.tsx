import { useState } from 'react'
import { UserMinus } from 'lucide-react'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import projectModalClose from '../../assets/icon/project-modal-close.svg'
import './RemoveMembersDialog.css'

export interface RemovableProjectMember {
  employeeId: number
  name: string
  projectId: number
  projectName: string
  version?: number
}

interface RemoveMembersDialogProps {
  members: RemovableProjectMember[]
  unaffectedCount?: number
  onClose: () => void
  onConfirm: () => Promise<void>
}

export function RemoveMembersDialog({
  members,
  unaffectedCount = 0,
  onClose,
  onConfirm,
}: Readonly<RemoveMembersDialogProps>) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const projects = new Set(members.map((member) => member.projectId))
  const singleMember = members.length === 1
  const title = singleMember
    ? `¿Quitar a ${members[0].name} del proyecto?`
    : `¿Quitar a ${members.length} colaboradores ${projects.size === 1 ? 'del proyecto' : 'de sus proyectos'}?`

  async function confirmRemoval(): Promise<void> {
    if (submitting || members.length === 0) return

    setSubmitting(true)
    setError('')
    try {
      await onConfirm()
      onClose()
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : 'No se pudo quitar a los colaboradores. Intenta de nuevo.')
    } finally {
      setSubmitting(false)
    }
  }

  function closeDialog(): void {
    if (!submitting) onClose()
  }

  return (
    <Modal
      open
      title={title}
      onClose={closeDialog}
      closeIcon={<img src={projectModalClose} alt="" />}
      className="remove-members-dialog__modal"
      overlayClassName="remove-members-dialog__overlay"
    >
      <div className="remove-members-dialog__body">
        <p className="remove-members-dialog__description">
          {singleMember ? 'Quedará' : 'Quedarán'} como <strong>Sin proyecto</strong>.{' '}
          {singleMember
            ? 'Su líder, rol y fecha final se borran; el registro del colaborador y el proyecto se mantienen.'
            : 'Se borrarán sus líderes, roles y fechas finales; los registros de los colaboradores y los proyectos se mantienen.'}
        </p>
        <ul className="remove-members-dialog__members" aria-label="Colaboradores que se quitarán">
          {members.map((member) => (
            <li key={member.employeeId}>
              {member.name} · {member.projectName}
            </li>
          ))}
        </ul>
        {unaffectedCount > 0 && (
          <p className="remove-members-dialog__unaffected">
            {unaffectedCount} seleccionado{unaffectedCount === 1 ? '' : 's'} sin proyecto no se modificará{unaffectedCount === 1 ? '' : 'n'}.
          </p>
        )}
        <p className="remove-members-dialog__audit">
          El cambio queda en la auditoría con el valor anterior.
        </p>
        {error && <p className="remove-members-dialog__error" role="alert">{error}</p>}
      </div>
      <footer className="remove-members-dialog__actions">
        <Button variant="secondary" disabled={submitting} onClick={closeDialog}>
          Cancelar
        </Button>
        <span className="remove-members-dialog__spacer" />
        <Button
          variant="danger"
          className="remove-members-dialog__confirm"
          icon={<UserMinus />}
          disabled={submitting || members.length === 0}
          onClick={() => void confirmRemoval()}
        >
          {submitting
            ? 'Quitando…'
            : singleMember
              ? 'Quitar del proyecto'
              : `Quitar ${members.length} colaboradores`}
        </Button>
      </footer>
    </Modal>
  )
}
