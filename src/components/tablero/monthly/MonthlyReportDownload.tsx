import { useState } from 'react'
import { Download } from 'lucide-react'
import {
  getMonthlyReportsApi,
  type MonthlyReportDetail,
  type MonthlyReportFormat,
} from '../../../services/monthlyReports'
import { ApiRequestError } from '../../../services/projects.types'
import { drawChartImage } from './monthlyReportChartImage'
import { downloadMonthlyReport } from './monthlyReportExport'

const FORMATS: Array<{ format: MonthlyReportFormat; label: string }> = [
  { format: 'XLSX', label: 'Excel' },
  { format: 'PDF', label: 'PDF' },
]

async function saveFile(file: Blob, fileName: string) {
  const { saveAs } = await import('file-saver')
  saveAs(file, fileName)
}

function downloadError(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 403) {
    return 'No tienes permiso para descargar el reporte mensual. Solo lo descarga el administrador de Operaciones.'
  }
  return 'No se pudo descargar el reporte. Inténtalo de nuevo.'
}

/** «Descargar Excel» y «Descargar PDF» de un mes generado (HE-06 HU-03, SCRUM-105). */
export function MonthlyReportDownload({ report }: Readonly<{ report: MonthlyReportDetail }>) {
  const [busy, setBusy] = useState<MonthlyReportFormat | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function download(format: MonthlyReportFormat) {
    setBusy(format)
    setError(null)
    try {
      await downloadMonthlyReport(report, format, {
        api: await getMonthlyReportsApi(),
        drawChart: drawChartImage,
        save: saveFile,
      })
    } catch (cause) {
      setError(downloadError(cause))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="monthly-report__download" role="group" aria-label="Descargar el reporte">
      {FORMATS.map(({ format, label }) => (
        <button
          key={format}
          type="button"
          className="monthly-report__button monthly-report__button--download"
          disabled={busy !== null}
          aria-busy={busy === format}
          onClick={() => void download(format)}
        >
          <Download size={16} aria-hidden="true" />
          {busy === format ? `Preparando ${label}…` : `Descargar ${label}`}
        </button>
      ))}
      {error && <p role="alert" className="monthly-report__download-error">{error}</p>}
    </div>
  )
}
