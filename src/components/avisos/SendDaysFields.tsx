import type { FieldErrors } from './noticeDraft'

interface SendDaysFieldsProps {
  labels: readonly string[]
  days: readonly string[]
  errors: FieldErrors
  onChange: (index: number, value: string) => void
}

/** Campos «días antes» de cada aviso, con el error de cada uno debajo (CA-01, CA-07). */
export function SendDaysFields({ labels, days, errors, onChange }: Readonly<SendDaysFieldsProps>) {
  return (
    <div className="avisos-days">
      {days.map((day, index) => {
        const id = `avisos-day-${index}`
        const error = errors[`sendDays[${index}]`]
        return (
          <div key={id} className="avisos-days__field">
            <label htmlFor={id}>{labels[index] ?? `Aviso ${index + 1}`}</label>
            <span className="avisos-days__input">
              <input
                id={id}
                inputMode="numeric"
                value={day}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                onChange={(event) => onChange(index, event.target.value)}
              />
              días antes
            </span>
            {error && (
              <span id={`${id}-error`} className="avisos-field-error">
                {error}
              </span>
            )}
          </div>
        )
      })}
      {errors.sendDays && <span className="avisos-field-error">{errors.sendDays}</span>}
    </div>
  )
}
