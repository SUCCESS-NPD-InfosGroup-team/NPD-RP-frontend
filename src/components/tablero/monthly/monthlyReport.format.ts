import type { MonthlyReportDetail } from '../../../services/monthlyReports'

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

export interface ReportFigure {
  label: string
  value: number
  /** El valor como se muestra: la variación neta lleva signo. */
  display: string
  detail: string
  tone?: 'hires' | 'departures'
}

/** Las cuatro cifras de un mes generado, igual en la pantalla, el Excel y el PDF (HU-03 CA-02). */
export function reportFigures(report: MonthlyReportDetail): ReportFigure[] {
  const month = monthName(report.period)
  const total = report.total ?? 0
  const hires = report.hires ?? 0
  const departures = report.departures ?? 0
  const net = report.netChange ?? 0
  return [
    { label: 'Total de colaboradores', value: total, display: String(total), detail: `al cierre de ${month}` },
    {
      label: 'Altas',
      value: hires,
      display: String(hires),
      detail: report.firstReport
        ? 'primer reporte: sin mes anterior para comparar'
        : `no estaban en el reporte de ${monthName(previousPeriod(report.period))}`,
      tone: 'hires',
    },
    { label: 'Bajas', value: departures, display: String(departures), detail: 'quedaron Sin proyecto en el mes', tone: 'departures' },
    { label: 'Variación neta', value: net, display: signed(net), detail: 'altas − bajas' },
  ]
}

/** «Cómo se cuenta», bajo las cifras. */
export const COUNTING_NOTE =
  'Alta: colaborador que está en este reporte y no estaba en el del mes anterior. Baja: colaborador que quedó ' +
  'Sin proyecto durante el mes (lo quitaron del proyecto, se desactivó su proyecto o pasó a Estado Baja). ' +
  'Cada reporte guarda su propia lista de colaboradores.'
