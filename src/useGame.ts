import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { gameStreamUrl, type GameDetailOut, type SseStreamResponse } from './api'
import { EMPTY_GAME, applyGameEvent, fromDetail, type GameState } from './gameState'
import { queries } from './queries'
import { openStream } from './stream'

export type ConnStatus = 'connecting' | 'connected' | 'error' | 'disconnected'

/** Between polls of a game waiting for a runner slot. */
const PENDING_POLL_MS = 3000

/** One game's state: `initial` (a server render's) or a fetch, polled while
    pending, then SSE updates while playing. */
export function useGame(id: string, initial?: { game: GameDetailOut; fetchedAt: number }) {
  const {
    data: detail,
    error,
    dataUpdatedAt,
    refetch,
  } = useQuery({
    ...queries.game(id),
    initialData: initial?.game,
    initialDataUpdatedAt: initial?.fetchedAt,
    // Fetched only on mount, while pending and after the end: a refetch racing
    // the stream could replay a move it then appends again.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (q) => (q.state.data?.status === 'pending' ? PENDING_POLL_MS : false),
  })

  const [state, setState] = useState<GameState>(() =>
    detail ? fromDetail(detail, dataUpdatedAt, []) : EMPTY_GAME,
  )
  const [syncedAt, setSyncedAt] = useState(dataUpdatedAt)
  if (detail && dataUpdatedAt !== syncedAt) {
    setSyncedAt(dataUpdatedAt)
    setState((s) => fromDetail(detail, dataUpdatedAt, s.uciLines))
  }

  const [connStatus, setConnStatus] = useState<ConnStatus>('connecting')
  // When the stream reported the end: the page watched it happen.
  const [endedAt, setEndedAt] = useState<number | null>(null)

  const status = state.status
  useEffect(() => {
    if (status !== 'playing') return
    // The next move's ply, to notice a gap.
    let ply: number | null = null
    const stream = openStream<SseStreamResponse>(gameStreamUrl(id), {
      onOpen: () => setConnStatus('connected'),
      onDown: () => setConnStatus('error'),
      onEvent: (event) => {
        if (event.type === 'snapshot') ply = event.ply
        else if (event.type === 'game_start') ply = 0
        else if (event.type === 'move') {
          if (ply !== null && event.ply !== ply) {
            stream.reopen()
            return
          }
          ply = event.ply + 1
        } else if (event.type === 'game_end') {
          stream.close()
          setConnStatus('disconnected')
          setEndedAt(Date.now())
          // The rest of the detail, such as the PGN.
          void refetch()
        }
        const now = Date.now()
        setState((s) => applyGameEvent(s, event, now))
      },
    })
    return () => stream.close()
  }, [id, status, refetch])

  return {
    // A failed poll keeps the game it already has.
    loadError: detail ? null : error,
    detail: detail ?? null,
    connStatus,
    ...state,
    whiteVersion: detail?.white_version_name ?? null,
    blackVersion: detail?.black_version_name ?? null,
    // A game is rated after its end event, so only a refetch brings these.
    whiteRating: detail?.white_rating ?? null,
    blackRating: detail?.black_rating ?? null,
    tc: detail?.tc ?? null,
    runnerId: detail?.runner_id ?? null,
    bookPlies: detail?.book_plies ?? 0,
    endedAt,
    refresh: refetch,
  }
}
