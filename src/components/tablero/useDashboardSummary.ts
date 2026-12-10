import { useEffect, useState } from 'react'
import { ApiRequestError } from '../../services/projects.types'
import { getDashboardApi } from '../../services/dashboard'
import type { DashboardSummary } from '../../services/dashboard.types'

export type DashboardSummaryState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'forbidden' }
  | { status: 'empty'; summary: DashboardSummary }
  | { status: 'success'; summary: DashboardSummary }

export function useDashboardSummary() {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<{
    attempt: number
    state: DashboardSummaryState
  }>({ attempt: 0, state: { status: 'loading' } })

  useEffect(() => {
    let active = true

    void getDashboardApi()
      .then((api) => api.getSummary())
      .then((summary) => {
        if (!active) return
        setResult({
          attempt,
          state: summary.clients.length === 0
            ? { status: 'empty', summary }
            : { status: 'success', summary },
        })
      })
      .catch((error: unknown) => {
        if (!active) return
        setResult({
          attempt,
          state: error instanceof ApiRequestError && error.status === 403
            ? { status: 'forbidden' }
            : { status: 'error' },
        })
      })

    return () => {
      active = false
    }
  }, [attempt])

  return {
    state: result.attempt === attempt ? result.state : { status: 'loading' as const },
    retry: () => setAttempt((current) => current + 1),
  }
}
