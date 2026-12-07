import { useQuery } from '@tanstack/react-query'
import { queries } from './queries'
import type { EngineOut, EngineVersionOut } from './api'

// Newest first, sharing the engine page's cache entry; undefined skips the fetch.
export function useEngineVersions(engine: EngineOut | undefined): EngineVersionOut[] {
  const { data } = useQuery({
    ...queries.engine(engine?.owner_login ?? '', engine?.name ?? ''),
    enabled: engine !== undefined,
    select: (d) => d.versions,
  })
  return data ?? []
}
