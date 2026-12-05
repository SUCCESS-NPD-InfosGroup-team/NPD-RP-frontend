import { useEffect, useState } from 'react'
import { ApiRequestError } from '../../services/projects.types'
import { getResourcesApi } from '../../services/resources'
import type { CatalogItem, ResourceResponse } from '../../services/resources.types'
import { todayIso } from '../../utils/dates'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Modal } from '../ui/Modal'
import './RemoveFromProjectModal.css'

interface RemoveFromProjectModalProps {
  resource: ResourceResponse
  onSaved: (resource: ResourceResponse) => void
  onClose: () => void
  onRefresh: () => void
}

export function RemoveFromProjectModal({
  resource,
  onSaved,
  onClose,
  onRefresh,
}: Readonly<RemoveFromProjectModalProps>) {
  const [reasons, setReasons] = useState<CatalogItem[]>([])
  const [reasonsError, setReasonsError] = useState(false)
  const [reasonId, setReasonId] = useState('')
  const [date, setDate] = useState(todayIso())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [dateError, setDateError] = useState('')

  useEffect(() => {
    let active = true
    getResourcesApi()
      .then((api) => api.getTerminationReasons())
      .then((items) => { if (active) setReasons(items) })
      .catch(() => { if (active) setReasonsError(true) })
    return () => { active = false }
  }, [])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setReasonError('')
    setDateError('')
    let invalid = false
    if (!reasonId) {
      setReasonError('Selecciona el motivo de desvinculación.')
      invalid = true
    }
    if (!date) {
      setDateError('Indica la fecha de desvinculación.')
      invalid = true
    } else if (date < resource.hireDate) {
      setDateError('No puede ser anterior al inicio de contrato.')
      invalid = true
    }
    if (invalid) return

    setSaving(true)
    try {
      const api = await getResourcesApi()
      onSaved(await api.terminateResource(resource.id, {
        version: resource.version,
        termination: { date, reasonId: Number(reasonId) },
      }))
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        if (cause.status === 400 && cause.errors?.length) {
          const byField = (field: string) => cause.errors
            ?.filter((item) => item.field === field || item.field === `termination.${field}`)
            .map((item) => item.message)
            .join(' ') ?? ''
          setReasonError(byField('reasonId'))
          setDateError(byField('date'))
          const others = cause.errors
            .filter((item) => !/(^|\.)(reasonId|date)$/.test(item.field))
            .map((item) => item.message)
          if (others.length) setError(others.join(' '))
          else if (!byField('reasonId') && !byField('date')) setError(cause.detail)
        } else if (cause.code === 'CONCURRENT_MODIFICATION') {
          setError(cause.updatedBy
            ? `Otra persona (${cause.updatedBy}) guardó cambios en este recurso. Se recargó la versión actual; vuelve a intentarlo.`
            : 'Otra persona guardó cambios en este recurso. Se recargó la versión actual; vuelve a intentarlo.')
          onRefresh()
        } else {
          setError(cause.detail)
        }
      } else {
        setError(cause instanceof Error ? cause.message : 'No se pudo quitar del proyecto.')
      }
    } finally {
      setSaving(false)
    }
  }

  const options = [
    { value: '', label: 'Selecciona un motivo' },
    ...reasons.map((reason) => ({ value: String(reason.id), label: reason.name })),
  ]

  return (
    <Modal open title="Quitar del proyecto" onClose={onClose} className="remove-from-project">
      <form onSubmit={(event) => void submit(event)} noValidate>
        <div className="remove-from-project__body">
          <p className="remove-from-project__intro">
            {resource.name} dejará de estar asignado a {resource.assignment?.project.name ?? 'el proyecto'} y
            pasará a estado Baja.
          </p>
          <Field
            id="remove-from-project-reason"
            label="Motivo de desvinculación *"
            type="select"
            options={options}
            value={reasonId}
            disabled={saving}
            state={reasonError ? 'error' : 'default'}
            error={reasonError}
            onChange={(event) => {
              setReasonId(event.target.value)
              setReasonError('')
            }}
          />
          <Field
            id="remove-from-project-date"
            label="Fecha de desvinculación *"
            inputType="date"
            value={date}
            disabled={saving}
            state={dateError ? 'error' : 'default'}
            error={dateError}
            onChange={(event) => {
              setDate(event.target.value)
              setDateError('')
            }}
          />
          {reasonsError && (
            <p className="remove-from-project__error" role="alert">No se pudieron cargar los motivos.</p>
          )}
          {error && <p className="remove-from-project__error" role="alert">{error}</p>}
        </div>
        <div className="ui-modal__actions">
          <Button variant="secondary" disabled={saving} onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Quitar del proyecto'}</Button>
        </div>
      </form>
    </Modal>
  )
}
