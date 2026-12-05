import { useState } from 'react'
import { ApiRequestError } from '../../services/projects.types'
import { getResourcesApi } from '../../services/resources'
import type { ResourceResponse } from '../../services/resources.types'
import { todayIso } from '../../utils/dates'
import { Button } from '../ui/Button'
import { Field } from '../ui/Field'
import { Modal } from '../ui/Modal'
import './ExtendEndDateModal.css'

interface ExtendEndDateModalProps {
  resource: ResourceResponse
  onSaved: (resource: ResourceResponse) => void
  onClose: () => void
  onNotPending: (message: string) => void
  onRefresh: () => void
}

export function ExtendEndDateModal({
  resource,
  onSaved,
  onClose,
  onNotPending,
  onRefresh,
}: Readonly<ExtendEndDateModalProps>) {
  const [endDate, setEndDate] = useState('')
  const [indefinite, setIndefinite] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [dateError, setDateError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setDateError('')
    if (!indefinite && !endDate) {
      setDateError('Indica una fecha final o marca Indefinido.')
      return
    }
    if (!indefinite && endDate < todayIso()) {
      setDateError('La fecha final no puede estar en el pasado.')
      return
    }

    setSaving(true)
    try {
      const api = await getResourcesApi()
      const saved = await api.extendEndDate(resource.id, indefinite
        ? { version: resource.version, indefinite: true }
        : { version: resource.version, endDate })
      onSaved(saved)
    } catch (cause) {
      if (cause instanceof ApiRequestError) {
        if (cause.status === 400 && cause.errors?.length) {
          const endDateMessages = cause.errors
            .filter((item) => item.field === 'endDate')
            .map((item) => item.message)
          setDateError(endDateMessages.join(' ') || cause.detail)
          const otherMessages = cause.errors
            .filter((item) => item.field !== 'endDate')
            .map((item) => item.message)
          if (otherMessages.length) setError(otherMessages.join(' '))
        } else if (cause.code === 'CONCURRENT_MODIFICATION') {
          setError(cause.updatedBy
            ? `Otra persona (${cause.updatedBy}) guardó cambios en este recurso. Se recargó la versión actual; vuelve a guardar.`
            : 'Otra persona guardó cambios en este recurso. Se recargó la versión actual; vuelve a guardar.')
          onRefresh()
        } else if (cause.code === 'NOT_PENDING_CONFIRMATION') {
          onNotPending(cause.detail)
          onRefresh()
          onClose()
        } else {
          setError(cause.detail)
        }
      } else {
        setError(cause instanceof Error ? cause.message : 'No se pudo extender la fecha final.')
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open title="Extender fecha final" onClose={onClose} className="extend-end-date">
      <form onSubmit={(event) => void submit(event)} noValidate>
        <div className="extend-end-date__body">
          <Field
            id="extend-end-date-value"
            label="Fecha final *"
            inputType="date"
            value={endDate}
            min={todayIso()}
            disabled={indefinite || saving}
            state={dateError ? 'error' : 'default'}
            error={dateError}
            onChange={(event) => {
              setEndDate(event.target.value)
              setDateError('')
            }}
          />
          <label className="extend-end-date__indefinite">
            <input
              type="checkbox"
              checked={indefinite}
              disabled={saving}
              onChange={(event) => {
                const checked = event.target.checked
                setIndefinite(checked)
                if (checked) setEndDate('')
                setDateError('')
              }}
            />
            <span>Indefinido</span>
          </label>
          {error && <p className="extend-end-date__error" role="alert">{error}</p>}
        </div>
        <div className="ui-modal__actions">
          <Button variant="secondary" disabled={saving} onClick={onClose}>Cancelar</Button>
          <Button type="submit" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Modal>
  )
}
