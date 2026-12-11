import { useEffect, useState } from 'react'
import { ApiRequestError } from '../../../services/projects.types'

export type ApiResourceState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; data: T }

/** Mensaje para el usuario: 403 tiene el suyo (CA-03); el resto, el genérico de la sección. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiRequestError && error.status === 403) {
    return 'No tienes permiso para ver el reporte mensual. Solo lo ve el administrador de Operaciones.'
  }
  return fallback
}

/**
 * Carga un recurso de la API cuando cambia `key` (`null` = no cargar nada). Mientras llega la respuesta
 * de la clave actual el estado es `loading`, así nunca se muestra el dato de otra clave.
 */
export function useApiResource<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
  fallbackError: string,
): { state: ApiResourceState<T>; retry: () => void } {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{ key: string; state: ApiResourceState<T> } | null>(null)
  const requestKey = key === null ? null : `${key}#${attempt}`

  useEffect(() => {
    if (requestKey === null) return
    const controller = new AbortController()
    load(controller.signal)
      .then((data) => setResult({ key: requestKey, state: { status: 'success', data } }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setResult({ key: requestKey, state: { status: 'error', message: errorMessage(error, fallbackError) } })
      })
    return () => controller.abort()
  }, [requestKey, load, fallbackError])

  let state: ApiResourceState<T> = { status: 'idle' }
  if (requestKey !== null) state = result?.key === requestKey ? result.state : { status: 'loading' }
  return { state, retry: () => setAttempt((current) => current + 1) }
}
