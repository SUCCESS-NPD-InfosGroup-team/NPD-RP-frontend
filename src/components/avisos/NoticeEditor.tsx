import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { noticeSettingsApi } from '../../services/noticeSettings.api'
import type { NoticeSetting, NoticeUser } from '../../services/noticeSettings.types'
import { ExclusionPicker } from './ExclusionPicker'
import { ExclusionTable } from './ExclusionTable'
import { NoticeRecipientsSection } from './NoticeRecipientsSection'
import { NOTICE_TEXTS } from './noticeLabels'
import { apiFieldErrors, dayErrors, draftOf, isDirty, parseDay, type FieldErrors } from './noticeDraft'
import { SendDaysFields } from './SendDaysFields'
import { SendDaysTimeline } from './SendDaysTimeline'

interface NoticeEditorProps {
  setting: NoticeSetting
  onSaved: (setting: NoticeSetting) => void
}

function changeText(at: string): string {
  return new Date(at).toLocaleString('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  })
}

/** Configuración de un aviso: días de envío y lista de exclusión, con Descartar y Guardar (CA-01 a CA-04, CA-07). */
export function NoticeEditor({ setting, onSaved }: Readonly<NoticeEditorProps>) {
  const { user } = useAuth()
  const [draft, setDraft] = useState(() => draftOf(setting))
  const [apiErrors, setApiErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const texts = NOTICE_TEXTS[setting.type]
  const errors = { ...apiErrors, ...dayErrors(draft) }
  const invalid = Object.keys(errors).length > 0
  const dirty = isDirty(draft, setting)
  const excludedIds = new Set(draft.exclusions.map((exclusion) => exclusion.userId))

  const changeDay = (index: number, value: string) => {
    setDraft((current) => ({ ...current, days: current.days.map((day, i) => (i === index ? value : day)) }))
    setApiErrors({})
  }

  const exclude = (person: NoticeUser) => {
    const exclusion = { ...person, excludedBy: user.fullName, excludedAt: '' }
    setDraft((current) => ({ ...current, exclusions: [...current.exclusions, exclusion] }))
    setApiErrors({})
  }

  const remove = (userId: number) => {
    setDraft((current) => ({ ...current, exclusions: current.exclusions.filter((e) => e.userId !== userId) }))
    setApiErrors({})
  }

  const save = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      onSaved(
        await noticeSettingsApi.save(setting.type, {
          sendDays: draft.days.map((day) => parseDay(day) ?? 0),
          excludedUserIds: draft.exclusions.map((exclusion) => exclusion.userId),
        }),
      )
    } catch (error) {
      const fields = apiFieldErrors(error)
      setApiErrors(fields)
      if (Object.keys(fields).length === 0) setSaveError('No se pudieron guardar los cambios. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  const discard = () => {
    setDraft(draftOf(setting))
    setApiErrors({})
    setSaveError(null)
  }

  return (
    <div className="avisos-panel">
      <section className="avisos-section" aria-labelledby="avisos-title">
        <h2 id="avisos-title" className="avisos-section__title">{texts.title}</h2>
        <p className="avisos-section__hint">{texts.description}</p>
        <h3 className="avisos-subtitle">Fechas de envío</h3>
        <SendDaysTimeline days={draft.days.map((day) => parseDay(day) ?? Number.NaN)} endLabel={texts.endLabel} />
        <SendDaysFields labels={texts.dayLabels} days={draft.days} errors={errors} onChange={changeDay} />
        {setting.resendEveryDays && (
          <p className="avisos-section__hint">
            Mientras no se registre la evaluación, se reenvía cada {setting.resendEveryDays} días.
          </p>
        )}
      </section>
      <NoticeRecipientsSection setting={setting} />
      <section className="avisos-section" aria-labelledby="avisos-exclusions">
        <h2 id="avisos-exclusions" className="avisos-section__title">Lista de exclusión</h2>
        <p className="avisos-section__hint">
          Estas personas no reciben este aviso aunque tengan el rol. No afecta a los otros avisos.
        </p>
        <ExclusionPicker
          candidates={setting.recipients.filter((recipient) => !excludedIds.has(recipient.userId))}
          onExclude={exclude}
        />
        {errors.excludedUserIds && <p className="avisos-field-error">{errors.excludedUserIds}</p>}
        <ExclusionTable exclusions={draft.exclusions} onRemove={remove} />
      </section>
      <footer className="avisos-footer">
        <span className="avisos-section__hint">
          {setting.lastChange
            ? `Último cambio: ${setting.lastChange.by}, ${changeText(setting.lastChange.at)}. Queda en la auditoría.`
            : 'Sin cambios registrados. Cada cambio queda en la auditoría.'}
        </span>
        {invalid && <span className="avisos-field-error">Corrige el campo marcado para guardar.</span>}
        {saveError && <span className="avisos-field-error" role="alert">{saveError}</span>}
        <button type="button" className="avisos-button" disabled={!dirty || saving} onClick={discard}>
          Descartar
        </button>
        <button
          type="button"
          className="avisos-button avisos-button--primary"
          disabled={!dirty || invalid || saving}
          onClick={() => void save()}
        >
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </footer>
    </div>
  )
}
