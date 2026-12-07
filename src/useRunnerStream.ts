import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { queries, queryPrefix } from './queries'
import { runnerStreamUrl, type RunnerLiveEvent } from './api'
import { openStream } from './stream'

// runner_id -> latest live status, from the runners SSE feed.
export function useRunnerStream(enabled = true): Map<string, RunnerLiveEvent> {
  const queryClient = useQueryClient()
  const [live, setLive] = useState<Map<string, RunnerLiveEvent>>(new Map())

  useEffect(() => {
    if (!enabled) return
    const stream = openStream<RunnerLiveEvent>(runnerStreamUrl(), {
      onOpen: (reopened) => {
        if (!reopened) return
        // The snapshot lists only online runners: one that left meanwhile
        // falls back to a refetched row.
        setLive(new Map())
        void queryClient.invalidateQueries(queries.runners())
        void queryClient.invalidateQueries({ queryKey: queryPrefix.runner })
      },
      onEvent: (event) =>
        setLive((prev) => {
          const next = new Map(prev)
          next.set(event.runner_id, event)
          return next
        }),
    })
    return () => stream.close()
  }, [queryClient, enabled])

  return live
}
