import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { playStreamUrl, type SsePlayStreamResponse } from './api'
import { appendLines, type LiveSearch, type LoggedLine } from './gameState'
import { queries } from './queries'
import { openStream } from './stream'

/** One human game's live state: the initial fetch, then SSE while playing. */
export function useHumanGame(id: string) {
  const queryClient = useQueryClient()
  // The stream writes every change into the cache.
  const { data: game, error } = useQuery({
    ...queries.humanGame(id),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const [connected, setConnected] = useState(true)
  const [liveSearch, setLiveSearch] = useState<LiveSearch | null>(null)
  const [uciLines, setUciLines] = useState<LoggedLine[]>([])

  const playing = game?.status === 'playing'
  useEffect(() => {
    if (!playing) return
    const stream = openStream<SsePlayStreamResponse>(playStreamUrl(id), {
      onOpen: () => {
        setConnected(true)
        // The backend sends its tail again on every connection.
        setUciLines([])
      },
      onDown: () => setConnected(false),
      onEvent: (event) => {
        if (event.type === 'state') {
          queryClient.setQueryData(queries.humanGame(id).queryKey, event.game)
          if (!event.game.thinking) setLiveSearch(null)
        } else if (event.type === 'engine_info') {
          setLiveSearch({ side: event.side, ply: event.ply, info: event.info })
        } else {
          setUciLines((prev) => appendLines(prev, event.lines))
        }
      },
    })
    return () => stream.close()
  }, [id, playing, queryClient])

  return { loadError: game ? null : error, game: game ?? null, connected, liveSearch, uciLines }
}
