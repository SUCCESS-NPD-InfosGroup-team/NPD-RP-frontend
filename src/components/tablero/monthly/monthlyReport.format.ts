const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]
const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

function parts(period: string): { year: string; month: number } {
  const [year = '', month = '1'] = period.split('-')
  return { year, month: Math.min(Math.max(Number(month) - 1, 0), 11) }
}

/** `2026-09` → «septiembre». */
export function monthName(period: string): string {
  return MONTHS[parts(period).month]
}

/** `2026-09` → «Septiembre 2026». */
export function periodLabel(period: string): string {
  const { year } = parts(period)
  const name = monthName(period)
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`
}

/** `2026-09` → `2026-08`. */
export function previousPeriod(period: string): string {
  const { year, month } = parts(period)
  const date = new Date(Number(year), month - 1, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Eje del gráfico: «nov 25» en el primer mes y en enero; si no, solo «dic». */
export function axisLabel(period: string, index: number): string {
  const { year, month } = parts(period)
  const short = SHORT_MONTHS[month]
  return index === 0 || month === 0 ? `${short} ${year.slice(2)}` : short
}

/** `2026-09-07` → «07 sep 2026». */
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-')
  return `${day} ${SHORT_MONTHS[Number(month) - 1]} ${year}`
}

/**
 * `2026-10-01T06:00:00-05:00` → «01 oct 2026, 06:00». La API envía la hora de Bogotá con su desfase,
 * así que se muestra tal cual, sin convertir a la zona del navegador.
 */
export function formatDateTime(value: string): string {
  const [date = '', time = ''] = value.split('T')
  return `${formatDate(date)}, ${time.slice(0, 5)}`
}

/** Variación neta con signo: «+3», «−2», «0». */
export function signed(value: number): string {
  if (value > 0) return `+${value}`
  if (value < 0) return `−${Math.abs(value)}`
  return '0'
}
