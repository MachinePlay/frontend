import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchGame,
  gameStreamUrl,
  type GameDetail,
  type GameStatus,
  type SearchInfo,
  type StreamEvent,
  type UciLine,
} from './api'
import { openStream } from './stream'

/** The search in progress; `ply` reveals a stale one after a move. */
export type LiveSearch = {
  side: 'white' | 'black'
  ply: number
  info: SearchInfo
}

/** A stable key: the buffer slides, so an index would re-render every row. */
export type LoggedLine = UciLine & { seq: number }

/** Bounds a long game watched from the first move. */
export const UCI_LIMIT = 2000

export function tag(
  lines: UciLine[],
  counter: { current: number },
): LoggedLine[] {
  const start = counter.current
  counter.current += lines.length
  return lines.map((line, i) => ({ ...line, seq: start + i }))
}

export type Clocks = { white: number; black: number; updatedAt: number }

export type ConnStatus = 'connecting' | 'connected' | 'error' | 'disconnected'

/** What the stream changes; the rest comes from `detail` alone. */
type Live = {
  whiteName: string | null
  blackName: string | null
  moves: string[]
  // Parallel to `moves`.
  evals: (SearchInfo | null)[]
  uciLines: LoggedLine[]
  result: string | null
  reason: string | null
  status: GameStatus | null
  clocks: Clocks | null
}

const EMPTY: Live = {
  whiteName: null,
  blackName: null,
  moves: [],
  evals: [],
  uciLines: [],
  result: null,
  reason: null,
  status: null,
  clocks: null,
}

const fromDetail = (g: GameDetail, at: number, uciLines: LoggedLine[]): Live => ({
  whiteName: g.white_name,
  blackName: g.black_name,
  moves: g.moves,
  evals: g.evals ?? [],
  uciLines,
  result: g.result,
  reason: g.reason ?? null,
  status: g.status,
  clocks: { white: g.white_clock, black: g.black_clock, updatedAt: at },
})

/** Between polls of a game waiting for a runner slot. */
const PENDING_POLL_MS = 3000

/** One game's state: `initial` (a server render's) or a fetch, polled while
    pending, then SSE updates while playing. */
export function useGame(id: string, initial?: { game: GameDetail; fetchedAt: number }) {
  const nextSeq = useRef(initial?.game.uci_tail?.length ?? 0)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [detail, setDetail] = useState<GameDetail | null>(initial?.game ?? null)
  const [live, setLive] = useState<Live>(() =>
    initial
      ? fromDetail(initial.game, initial.fetchedAt, tag(initial.game.uci_tail ?? [], { current: 0 }))
      : EMPTY,
  )
  const [connStatus, setConnStatus] = useState<ConnStatus>('connecting')
  const [liveSearch, setLiveSearch] = useState<LiveSearch | null>(null)
  // When the stream reported the end: the page watched it happen.
  const [endedAt, setEndedAt] = useState<number | null>(null)

  useEffect(() => {
    if (detail) return
    let cancelled = false
    fetchGame(id)
      .then((g) => {
        if (cancelled) return
        setDetail(g)
        setLive(fromDetail(g, Date.now(), tag(g.uci_tail ?? [], nextSeq)))
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e)
      })
    return () => {
      cancelled = true
    }
  }, [id, detail])

  const refresh = useCallback(
    () =>
      fetchGame(id).then((g) => {
        setDetail(g)
        setLive(fromDetail(g, Date.now(), tag(g.uci_tail ?? [], nextSeq)))
      }),
    [id],
  )

  const status = live.status
  useEffect(() => {
    if (status !== 'pending') return
    const timer = setInterval(() => void refresh().catch(() => {}), PENDING_POLL_MS)
    return () => clearInterval(timer)
  }, [status, refresh])

  useEffect(() => {
    if (status !== 'playing') return
    // The next move's ply, to notice a gap.
    let ply: number | null = null
    const clocksOf = (ev: { white_clock: number; black_clock: number }): Clocks => ({
      white: ev.white_clock,
      black: ev.black_clock,
      updatedAt: Date.now(),
    })
    const stream = openStream<StreamEvent>(gameStreamUrl(id), {
      onOpen: () => setConnStatus('connected'),
      onDown: () => setConnStatus('error'),
      onEvent: (event) => {
        if (event.type === 'snapshot') {
          ply = event.ply
          // The UCI tail follows, again.
          nextSeq.current = 0
          setLive((s) => ({
            ...s,
            whiteName: event.white_name,
            blackName: event.black_name,
            moves: event.moves ?? [],
            evals: event.evals ?? [],
            uciLines: [],
            result: event.result,
            clocks: clocksOf(event),
            status: event.status,
          }))
        } else if (event.type === 'game_start') {
          ply = 0
          nextSeq.current = 0
          setLiveSearch(null)
          setLive({
            ...EMPTY,
            whiteName: event.white_name,
            blackName: event.black_name,
            status: 'playing',
          })
        } else if (event.type === 'move') {
          if (ply !== null && event.ply !== ply) {
            stream.reopen()
            return
          }
          ply = event.ply + 1
          setLive((s) => ({
            ...s,
            moves: [...s.moves, event.san],
            evals: [...s.evals, event.analysis ?? null],
            clocks: clocksOf(event),
          }))
        } else if (event.type === 'engine_info') {
          setLiveSearch({ side: event.side, ply: event.ply, info: event.info })
        } else if (event.type === 'uci_log') {
          const batch = tag(event.lines, nextSeq)
          setLive((s) => ({ ...s, uciLines: [...s.uciLines, ...batch].slice(-UCI_LIMIT) }))
        } else if (event.type === 'game_end') {
          stream.close()
          setConnStatus('disconnected')
          setEndedAt(Date.now())
          setLive((s) => ({
            ...s,
            result: event.result,
            reason: event.reason ?? null,
            status: event.status ?? 'ended',
          }))
          // The rest of the detail, such as the PGN.
          fetchGame(id)
            .then((g) => {
              setDetail(g)
              setLive((s) =>
                fromDetail(
                  g,
                  Date.now(),
                  s.uciLines.length ? s.uciLines : tag(g.uci_tail ?? [], nextSeq),
                ),
              )
            })
            .catch(() => {})
        }
      },
    })
    return () => stream.close()
  }, [id, status])

  return {
    loadError,
    detail,
    connStatus,
    ...live,
    whiteVersion: detail?.white_version_name ?? null,
    blackVersion: detail?.black_version_name ?? null,
    // A game is rated after its end event, so only a refetch brings these.
    whiteRating: detail?.white_rating ?? null,
    blackRating: detail?.black_rating ?? null,
    tc: detail?.tc ?? null,
    runnerId: detail?.runner_id ?? null,
    bookPlies: detail?.book_plies ?? 0,
    liveSearch,
    endedAt,
    refresh,
  }
}
