interface SendDaysTimelineProps {
  /** Días antes del final de cada aviso, del primero al último */
  days: readonly number[]
  /** «FIN» o «DÍA 90» */
  endLabel: string
}

/** Escala de la línea: al menos 40 días, y siempre 10 días más que el primer aviso. */
function scaleOf(days: readonly number[]): number {
  const valid = days.filter((day) => Number.isFinite(day) && day > 0)
  const first = valid.length > 0 ? Math.max(...valid) : 0
  return Math.max(40, Math.ceil((first + 5) / 10) * 10)
}

/** Línea de tiempo de «Fechas de envío»: dónde cae cada aviso antes de la fecha final. */
export function SendDaysTimeline({ days, endLabel }: Readonly<SendDaysTimelineProps>) {
  const scale = scaleOf(days)
  const position = (day: number) => `${((scale - day) / scale) * 100}%`
  const ticks = Array.from({ length: 5 }, (_, i) => Math.round(scale - (scale / 4) * i))
  const several = days.length > 1

  return (
    <div className="avisos-timeline" aria-hidden="true">
      <div className="avisos-timeline__track">
        {days.map((day, index) =>
          Number.isFinite(day) && day > 0 && day <= scale ? (
            <span key={index} className="avisos-timeline__marker" style={{ left: position(day) }}>
              <span className="avisos-timeline__label">
                {several ? `Aviso ${index + 1} · ${day} días` : `Aviso ${day} días`}
              </span>
            </span>
          ) : null,
        )}
        <span className="avisos-timeline__end"><span className="avisos-timeline__end-label">{endLabel}</span></span>
      </div>
      <div className="avisos-timeline__ticks">
        {ticks.map((tick) => (
          <span key={tick}>{tick === 0 ? '0' : `${tick} d`}</span>
        ))}
      </div>
    </div>
  )
}
