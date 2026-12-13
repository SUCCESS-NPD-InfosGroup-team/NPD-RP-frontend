import { afterEach, describe, expect, it, vi } from 'vitest'
import { CHART_HEIGHT, CHART_WIDTH, drawChartImage } from './monthlyReportChartImage'

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='

/** Contexto 2D falso: jsdom no dibuja, así que se registra qué se pintó. */
function fakeContext() {
  const calls: Array<{ op: string; args: unknown[]; fillStyle: unknown; font: unknown }> = []
  const context: Record<string, unknown> = { fillStyle: '', strokeStyle: '', font: '', lineWidth: 1, textAlign: 'left' }
  for (const op of ['scale', 'fillRect', 'strokeRect', 'beginPath', 'moveTo', 'lineTo', 'stroke', 'fillText']) {
    context[op] = (...args: unknown[]) => calls.push({ op, args, fillStyle: context.fillStyle, font: context.font })
  }
  return { context, calls }
}

afterEach(() => vi.restoreAllMocks())

describe('drawChartImage', () => {
  it('draws the bars of the series with their values and highlights the chosen month (CA-02)', () => {
    const { context, calls } = fakeContext()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(`data:image/png;base64,${PNG_BASE64}`)

    const image = drawChartImage([
      { period: '2026-08', hires: 6, departures: 1 },
      { period: '2026-09', hires: 3, departures: 0 },
      { period: '2026-10', hires: null, departures: null },
    ], '2026-09')

    expect(image.width).toBe(CHART_WIDTH)
    expect(image.height).toBe(CHART_HEIGHT)
    expect(image.dataUrl).toBe(`data:image/png;base64,${PNG_BASE64}`)
    expect(Array.from(image.png.slice(1, 4), (byte) => String.fromCharCode(byte)).join('')).toBe('PNG')

    const texts = calls.filter((call) => call.op === 'fillText').map((call) => call.args[0])
    expect(texts).toEqual(['6', '1', 'ago 26', '3', '0', 'sep', 'sin reporte', 'oct', 'Altas', 'Bajas'])
    const bars = calls.filter((call) => call.op === 'fillRect').slice(1, 5)
    expect(bars.map((call) => call.fillStyle)).toEqual(['#003d7a', '#ff9a66', '#003d7a', '#ff9a66'])
    // La barra más alta (6) ocupa todo el alto; la de 3, la mitad
    expect(bars[0].args[3]).toBeCloseTo((bars[2].args[3] as number) * 2)
    expect(calls.filter((call) => call.op === 'strokeRect')).toHaveLength(1)
    expect(calls.find((call) => call.args[0] === 'sep')?.font).toMatch(/^bold/)
  })

  it('fails when the browser cannot draw', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(() => drawChartImage([], '2026-09')).toThrow('El navegador no puede dibujar el gráfico.')
  })
})
