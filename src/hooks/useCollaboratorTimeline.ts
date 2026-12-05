import { useCallback, useEffect, useState } from 'react'
import { getHistoryApi } from '../services/history'
import type { TimelineFilters, TimelinePage, TimelineSummary } from '../services/history.types'

interface RequestState<T> {
  requestKey: string
  data?: T
  error?: unknown
}

interface CollaboratorTimelineState {
  timeline?: TimelinePage
  timelineLoading: boolean
  timelineError?: unknown
  summary?: TimelineSummary
  summaryLoading: boolean
  summaryError?: unknown
  refetchTimeline: () => void
  refetchSummary: () => void
}

export function useCollaboratorTimeline(
  resourceId: string | null,
  filters: TimelineFilters,
  page: number,
  rangeIsValid = true,
): CollaboratorTimelineState {
  const [timelineState, setTimelineState] = useState<RequestState<TimelinePage>>({ requestKey: '' })
  const [summaryState, setSummaryState] = useState<RequestState<TimelineSummary>>({ requestKey: '' })
  const [timelineReload, setTimelineReload] = useState(0)
  const [summaryReload, setSummaryReload] = useState(0)
  const { type, from, to } = filters
  const timelineRequestKey = `${resourceId ?? ''}|${type ?? ''}|${from ?? ''}|${to ?? ''}|${page}|${timelineReload}`
  const summaryRequestKey = `${resourceId ?? ''}|${summaryReload}`

  useEffect(() => {
    if (resourceId === null) return
    let active = true

    void getHistoryApi()
      .then((api) => api.getTimelineSummary(resourceId))
      .then((data) => {
        if (active) setSummaryState({ requestKey: summaryRequestKey, data })
      })
      .catch((error: unknown) => {
        if (active) setSummaryState({ requestKey: summaryRequestKey, error })
      })

    return () => {
      active = false
    }
  }, [resourceId, summaryReload, summaryRequestKey])

  useEffect(() => {
    if (resourceId === null || !rangeIsValid) return
    let active = true

    void getHistoryApi()
      .then((api) => api.listTimeline(resourceId, { type, from, to }, page))
      .then((data) => {
        if (active) setTimelineState({ requestKey: timelineRequestKey, data })
      })
      .catch((error: unknown) => {
        if (active) setTimelineState({ requestKey: timelineRequestKey, error })
      })

    return () => {
      active = false
    }
  }, [from, page, rangeIsValid, resourceId, timelineReload, timelineRequestKey, to, type])

  const refetchTimeline = useCallback(() => setTimelineReload((value) => value + 1), [])
  const refetchSummary = useCallback(() => setSummaryReload((value) => value + 1), [])
  const timelineMatchesRequest = timelineState.requestKey === timelineRequestKey
  const summaryMatchesRequest = summaryState.requestKey === summaryRequestKey

  return {
    timeline: timelineMatchesRequest ? timelineState.data : undefined,
    timelineLoading: resourceId !== null && rangeIsValid && !timelineMatchesRequest,
    timelineError: timelineMatchesRequest ? timelineState.error : undefined,
    summary: summaryMatchesRequest ? summaryState.data : undefined,
    summaryLoading: resourceId !== null && !summaryMatchesRequest,
    summaryError: summaryMatchesRequest ? summaryState.error : undefined,
    refetchTimeline,
    refetchSummary,
  }
}
