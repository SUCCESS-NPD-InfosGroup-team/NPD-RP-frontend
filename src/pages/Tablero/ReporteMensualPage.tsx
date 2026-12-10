import { useCallback, useEffect, useState } from 'react'
import {
  getMonthlyReportsApi,
  type MonthlyReportDetail,
  type MonthlyReportSummary,
} from '../../services/monthlyReports'

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

function formatPeriodLabel(period: string): string {
  const [year, monthStr] = period.split('-')
  const monthIndex = Number(monthStr) - 1
  if (!year || monthIndex < 0 || monthIndex > 11) return period
  return `${MONTH_NAMES[monthIndex]} ${year}`
}

function sanitizeErrorMessage(message: string | null | undefined, fallback: string): string {
  if (!message) return fallback
  const trimmed = message.trim()
  if (!trimmed || /no static resource|\/?api\/v\d+\//i.test(trimmed)) {
    return fallback
  }
  return trimmed
}

function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message) {
    return sanitizeErrorMessage(error.message, fallback)
  }
  if (typeof error === 'string') {
    return sanitizeErrorMessage(error, fallback)
  }
  return fallback
}

export function ReporteMensualPage() {
  const [reports, setReports] = useState<MonthlyReportSummary[]>([])
  const [page, setPage] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null)
  const [detail, setDetail] = useState<MonthlyReportDetail | null>(null)

  const [loadingList, setLoadingList] = useState(true)
  const [listError, setListError] = useState<string | null>(null)

  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [downloadingPeriod, setDownloadingPeriod] = useState<string | null>(null)
  const [downloadError, setDownloadError] = useState<string | null>(null)

  const loadReportsPage = useCallback((targetPage: number) => {
    setLoadingList(true)
    setListError(null)

    void getMonthlyReportsApi()
      .then((api) => api.listReports(targetPage, 12))
      .then((response) => {
        setReports(response.items)
        setPage(response.page.number)
        setTotalPages(Math.max(response.page.totalPages, 1))

        const firstAvailable =
          response.items.find((item) => item.status === 'GENERATED') ?? response.items[0] ?? null
        setSelectedPeriod((current) => current ?? firstAvailable?.period ?? null)
      })
      .catch((error: unknown) => {
        setListError(getErrorMessage(error, 'No se pudo cargar el historial de reportes mensuales.'))
      })
      .finally(() => {
        setLoadingList(false)
      })
  }, [])

  useEffect(() => {
    let active = true

    void getMonthlyReportsApi()
      .then((api) => api.listReports(0, 12))
      .then((response) => {
        if (!active) return
        setReports(response.items)
        setPage(response.page.number)
        setTotalPages(Math.max(response.page.totalPages, 1))
        setListError(null)

        const firstAvailable =
          response.items.find((item) => item.status === 'GENERATED') ?? response.items[0] ?? null
        setSelectedPeriod((current) => current ?? firstAvailable?.period ?? null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setListError(getErrorMessage(error, 'No se pudo cargar el historial de reportes mensuales.'))
      })
      .finally(() => {
        if (!active) return
        setLoadingList(false)
      })

    return () => {
      active = false
    }
  }, [])

  const selectedSummary = reports.find((item) => item.period === selectedPeriod) ?? null
  const isSelectedFailed = selectedSummary?.status === 'FAILED'

  useEffect(() => {
    if (!selectedPeriod || isSelectedFailed) return

    let active = true

    void getMonthlyReportsApi()
      .then((api) => api.getReportDetail(selectedPeriod))
      .then((response) => {
        if (!active) return
        setDetail(response)
        setDetailError(null)
      })
      .catch((error: unknown) => {
        if (!active) return
        setDetail(null)
        setDetailError(getErrorMessage(error, 'No se pudo cargar el detalle del reporte seleccionado.'))
      })
      .finally(() => {
        if (!active) return
        setLoadingDetail(false)
      })

    return () => {
      active = false
    }
  }, [selectedPeriod, isSelectedFailed])

  function handleSelectPeriod(period: string) {
    const targetSummary = reports.find((item) => item.period === period)
    setSelectedPeriod(period)
    setDetail(null)
    setDetailError(null)
    setLoadingDetail(Boolean(targetSummary && targetSummary.status !== 'FAILED'))
  }

  async function handleDownload(period: string) {
    setDownloadingPeriod(period)
    setDownloadError(null)
    try {
      const [api, { saveAs }] = await Promise.all([
        getMonthlyReportsApi(),
        import('file-saver'),
      ])
      const { blob, fileName } = await api.downloadReportFile(period, 'xlsx')
      saveAs(blob, fileName)
    } catch (error) {
      setDownloadError(getErrorMessage(error, `No se pudo descargar el reporte de ${period}.`))
    } finally {
      setDownloadingPeriod(null)
    }
  }

  return (
    <section className="screen" aria-labelledby="monthly-report-heading">
      <header className="page-header">
        <div>
          <h1 id="monthly-report-heading" className="page-heading">
            Tablero — Reporte mensual de ingresos y salidas
          </h1>
          <p>
            Consulta los cortes mensuales generados automáticamente y descarga el detalle en Excel.
          </p>
        </div>
      </header>

      {listError && (
        <div role="alert" className="error-banner">
          <p>{listError}</p>
          <button type="button" onClick={() => loadReportsPage(page)}>
            Reintentar
          </button>
        </div>
      )}

      {downloadError && (
        <div role="alert" className="error-banner">
          <p>{downloadError}</p>
        </div>
      )}

      {loadingList ? (
        <p>Cargando reportes mensuales…</p>
      ) : reports.length === 0 ? (
        <p>Aún no hay reportes mensuales generados.</p>
      ) : (
        <div className="monthly-reports-layout">
          <section aria-label="Historial de reportes mensuales">
            <h2>Periodos disponibles</h2>
            <table>
              <thead>
                <tr>
                  <th>Periodo</th>
                  <th>Estado</th>
                  <th>Total</th>
                  <th>Ingresos</th>
                  <th>Salidas</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((item) => {
                  const isSelected = item.period === selectedPeriod
                  const isFailed = item.status === 'FAILED'
                  const isDownloading = downloadingPeriod === item.period

                  return (
                    <tr key={item.period} aria-selected={isSelected}>
                      <td>
                        <button type="button" onClick={() => handleSelectPeriod(item.period)}>
                          {formatPeriodLabel(item.period)} ({item.period})
                        </button>
                        {item.firstReport && <span> · Primer reporte</span>}
                      </td>
                      <td>{isFailed ? 'Fallido' : 'Generado'}</td>
                      <td>{item.total ?? '—'}</td>
                      <td>{item.hires ?? '—'}</td>
                      <td>{item.departures ?? '—'}</td>
                      <td>
                        <button
                          type="button"
                          disabled={isFailed || isDownloading}
                          onClick={() => void handleDownload(item.period)}
                        >
                          {isDownloading ? 'Descargando…' : 'Descargar Excel'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>

            {totalPages > 1 && (
              <nav aria-label="Paginación de reportes">
                <button
                  type="button"
                  disabled={page <= 0}
                  onClick={() => loadReportsPage(page - 1)}
                >
                  Anterior
                </button>
                <span>
                  Página {page + 1} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => loadReportsPage(page + 1)}
                >
                  Siguiente
                </button>
              </nav>
            )}
          </section>

          {selectedPeriod && (
            <section aria-label={`Detalle de ${selectedPeriod}`}>
              <h2>Detalle: {formatPeriodLabel(selectedPeriod)}</h2>

              {isSelectedFailed ? (
                <div role="alert" className="error-banner">
                  <p>
                    {sanitizeErrorMessage(
                      selectedSummary?.error,
                      'La generación automática de este reporte falló.',
                    )}
                  </p>
                </div>
              ) : loadingDetail ? (
                <p>Cargando detalle del mes…</p>
              ) : detailError ? (
                <div role="alert" className="error-banner">
                  <p>{detailError}</p>
                  <button type="button" onClick={() => handleSelectPeriod(selectedPeriod)}>
                    Reintentar
                  </button>
                </div>
              ) : detail ? (
                <>
                  <div>
                    <p>
                      <strong>Total activo:</strong> {detail.total} ·{' '}
                      <strong>Ingresos:</strong> {detail.hireCount} ·{' '}
                      <strong>Salidas:</strong> {detail.departureCount}
                    </p>
                    {detail.firstReport && (
                      <p>
                        Este es el primer reporte registrado (sin mes previo de comparación,
                        ingresos en 0).
                      </p>
                    )}
                    <button
                      type="button"
                      disabled={downloadingPeriod === detail.period}
                      onClick={() => void handleDownload(detail.period)}
                    >
                      {downloadingPeriod === detail.period
                        ? 'Descargando…'
                        : `Descargar reporte-mensual-${detail.period}.xlsx`}
                    </button>
                  </div>

                  {detail.hireCount === 0 && detail.departureCount === 0 ? (
                    <p>No se registraron ingresos ni salidas durante este mes.</p>
                  ) : (
                    <>
                      <h3>Ingresos ({detail.hireCount})</h3>
                      {detail.hires.length === 0 ? (
                        <p>Sin ingresos registrados en este periodo.</p>
                      ) : (
                        <table>
                          <thead>
                            <tr>
                              <th>N.º empleado</th>
                              <th>Nombre</th>
                              <th>Cliente</th>
                              <th>Proyecto</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.hires.map((hire) => (
                              <tr key={hire.id}>
                                <td>{hire.employeeNumber}</td>
                                <td>{hire.name}</td>
                                <td>{hire.client?.name ?? 'Sin cliente'}</td>
                                <td>{hire.project?.name ?? 'Sin proyecto'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}

                      <h3>Salidas ({detail.departureCount})</h3>
                      {detail.departures.length === 0 ? (
                        <p>Sin salidas registradas en este periodo.</p>
                      ) : (
                        <table>
                          <thead>
                            <tr>
                              <th>N.º empleado</th>
                              <th>Nombre</th>
                              <th>Fecha</th>
                              <th>Motivo</th>
                              <th>Cliente anterior</th>
                              <th>Proyecto anterior</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detail.departures.map((dep) => (
                              <tr key={dep.id}>
                                <td>{dep.employeeNumber}</td>
                                <td>{dep.name}</td>
                                <td>{dep.date}</td>
                                <td>{dep.reason.label}</td>
                                <td>{dep.previousClient?.name ?? 'Sin cliente'}</td>
                                <td>{dep.previousProject?.name ?? 'Sin proyecto'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </>
                  )}
                </>
              ) : null}
            </section>
          )}
        </div>
      )}
    </section>
  )
}