import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queries } from './queries'
import { takesGames, type EngineOut } from './api'

/** Engines with an uploaded version, the only ones that can play. */
export function usePlayableEngines(): EngineOut[] {
  const { data = [] } = useQuery({
    ...queries.engines(),
    select: (engines) => engines.filter((e) => e.version_count > 0),
  })
  return data
}

/** The runners and the one picked: the first taking games until the user
    chooses another. */
export function useRunnerPick() {
  const { data: runners = [] } = useQuery(queries.runners())
  const [picked, setPicked] = useState('')
  const runnerId =
    picked || runners.find(takesGames)?.runner_id || runners[0]?.runner_id || ''
  const runner = runners.find((r) => r.runner_id === runnerId)
  return { runners, runnerId, runner, pick: setPicked }
}
