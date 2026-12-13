import type { MonthlySeriesPoint } from '../../../services/monthlyReports'
import { axisLabel } from './monthlyReport.format'

/** Mismos colores que el gráfico de la pantalla (`--brand-navy`, bajas y `--text-primary`). */
const HIRES = '#003d7a'
const DEPARTURES = '#ff9a66'
const TEXT = '#333333'
const MUTED = '#6b6b6b'
const AXIS = '#d9d9d9'

/** Tamaño lógico de la imagen; se dibuja al doble para que se vea nítida en el PDF y en Excel. */
export const CHART_WIDTH = 900
export const CHART_HEIGHT = 300
const SCALE = 2

export interface ChartImage {
  /** PNG, para incrustarlo en el Excel. */
  png: Uint8Array
  /** El mismo PNG como `data:` URL, para el PDF. */
  dataUrl: string
  width: number
  height: number
}

/**
 * Dibuja las barras pareadas de altas y bajas de los 12 meses, con el mes elegido resaltado, a partir de la
 * misma serie que pinta la pantalla (HU-03 CA-02). Cada barra lleva su valor encima, para poder cotejarlo.
 */
export function drawChartImage(series: MonthlySeriesPoint[], selectedPeriod: string): ChartImage {
  const canvas = document.createElement('canvas')
  canvas.width = CHART_WIDTH * SCALE
  canvas.height = CHART_HEIGHT * SCALE
  const context = canvas.getContext('2d')
  if (!context) throw new Error('El navegador no puede dibujar el gráfico.')
  context.scale(SCALE, SCALE)
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, CHART_WIDTH, CHART_HEIGHT)

  const top = 24
  const bottom = CHART_HEIGHT - 52
  const left = 16
  const slot = (CHART_WIDTH - left * 2) / Math.max(series.length, 1)
  const barWidth = Math.min(slot * 0.3, 28)
  const max = Math.max(1, ...series.flatMap((point) => [point.hires ?? 0, point.departures ?? 0]))
  const heightOf = (value: number) => ((bottom - top) * value) / max

  context.strokeStyle = AXIS
  context.lineWidth = 1
  context.beginPath()
  context.moveTo(left, bottom + 0.5)
  context.lineTo(CHART_WIDTH - left, bottom + 0.5)
  context.stroke()

  context.textAlign = 'center'
  series.forEach((point, index) => {
    const center = left + slot * index + slot / 2
    const selected = point.period === selectedPeriod
    if (point.hires !== null && point.departures !== null) {
      bar(context, center - barWidth - 1, barWidth, point.hires, heightOf(point.hires), bottom, HIRES, selected)
      bar(context, center + 1, barWidth, point.departures, heightOf(point.departures), bottom, DEPARTURES, false)
    } else {
      context.fillStyle = MUTED
      context.font = '11px Arial, sans-serif'
      context.fillText('sin reporte', center, bottom - 6)
    }
    context.fillStyle = TEXT
    context.font = `${selected ? 'bold ' : ''}12px Arial, sans-serif`
    context.fillText(axisLabel(point.period, index), center, bottom + 18)
  })

  legend(context, CHART_HEIGHT - 14)

  const dataUrl = canvas.toDataURL('image/png')
  return { png: base64ToBytes(dataUrl.split(',')[1] ?? ''), dataUrl, width: CHART_WIDTH, height: CHART_HEIGHT }
}

function bar(
  context: CanvasRenderingContext2D,
  x: number,
  width: number,
  value: number,
  height: number,
  bottom: number,
  color: string,
  selected: boolean,
) {
  context.fillStyle = color
  context.fillRect(x, bottom - height, width, height)
  if (selected) {
    context.strokeStyle = TEXT
    context.lineWidth = 2
    context.strokeRect(x, bottom - height, width, height)
  }
  context.fillStyle = TEXT
  context.font = '11px Arial, sans-serif'
  context.fillText(String(value), x + width / 2, bottom - height - 4)
}

function legend(context: CanvasRenderingContext2D, y: number) {
  context.textAlign = 'left'
  context.font = '12px Arial, sans-serif'
  let x = 16
  for (const [label, color] of [['Altas', HIRES], ['Bajas', DEPARTURES]] as const) {
    context.fillStyle = color
    context.fillRect(x, y - 9, 10, 10)
    context.fillStyle = TEXT
    context.fillText(label, x + 14, y)
    x += 70
  }
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return bytes
}
