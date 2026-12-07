import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { runnerStreamUrl, type RunnerLive } from './api'
import { openStream } from './stream'

// runner_id -> latest live status, from the runners SSE feed.
export function useRunnerStream(enabled = true): Map<string, RunnerLive> {
  const queryClient = useQueryClient()
  const [live, setLive] = useState<Map<string, RunnerLive>>(new Map())

  useEffect(() => {
    if (!enabled) return
    const stream = openStream<RunnerLive>(runnerStreamUrl(), {
      onOpen: (reopened) => {
        if (!reopened) return
        // The snapshot lists only online runners: one that left meanwhile
        // falls back to a refetched row.
        setLive(new Map())
        void queryClient.invalidateQueries({ queryKey: ['runners'] })
        void queryClient.invalidateQueries({ queryKey: ['runner'] })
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
