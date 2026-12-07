import type {
  GameDetailOut,
  GameStatus,
  SearchInfo,
  Side,
  SseStreamResponse,
  UciLine,
} from './api'

/** The search in progress; `ply` reveals a stale one after a move. */
export type LiveSearch = { side: Side; ply: number; info: SearchInfo }

/** A stable key: the buffer slides, so an index would re-render every row. */
export type LoggedLine = UciLine & { seq: number }

/** Bounds a long game watched from the first move. */
export const UCI_LIMIT = 2000

/** `log` with `lines` appended, numbered on from its last line. */
export function appendLines(log: LoggedLine[], lines: UciLine[]): LoggedLine[] {
  const start = (log.at(-1)?.seq ?? -1) + 1
  return [...log, ...lines.map((line, i) => ({ ...line, seq: start + i }))].slice(-UCI_LIMIT)
}

export type Clocks = { white: number; black: number; updatedAt: number }

/** What the stream changes; the rest of a game comes from its detail alone. */
export type GameState = {
  whiteName: string | null
  blackName: string | null
  moves: string[]
  // Parallel to `moves`.
  evals: (SearchInfo | null)[]
  uciLines: LoggedLine[]
  liveSearch: LiveSearch | null
  result: string | null
  reason: string | null
  status: GameStatus | null
  clocks: Clocks | null
}

export const EMPTY_GAME: GameState = {
  whiteName: null,
  blackName: null,
  moves: [],
  evals: [],
  uciLines: [],
  liveSearch: null,
  result: null,
  reason: null,
  status: null,
  clocks: null,
}

/** A fetched detail's state; `uciLines` carries over a log the stream built. */
export const fromDetail = (g: GameDetailOut, at: number, uciLines: LoggedLine[]): GameState => ({
  whiteName: g.white_name,
  blackName: g.black_name,
  moves: g.moves,
  evals: g.evals,
  uciLines: uciLines.length ? uciLines : appendLines([], g.uci_tail),
  liveSearch: null,
  result: g.result,
  reason: g.reason,
  status: g.status,
  clocks: { white: g.white_clock, black: g.black_clock, updatedAt: at },
})

const clocksAt = (ev: { white_clock: number; black_clock: number }, now: number): Clocks => ({
  white: ev.white_clock,
  black: ev.black_clock,
  updatedAt: now,
})

/** Merge one /stream/game event. Gaps and the end's refetch are the caller's. */
export function applyGameEvent(s: GameState, event: SseStreamResponse, now: number): GameState {
  switch (event.type) {
    case 'snapshot':
      // The UCI tail follows, again.
      return {
        ...s,
        whiteName: event.white_name,
        blackName: event.black_name,
        moves: event.moves,
        evals: event.evals,
        uciLines: [],
        result: event.result,
        clocks: clocksAt(event, now),
        status: event.status,
      }
    case 'game_start':
      return {
        ...EMPTY_GAME,
        whiteName: event.white_name,
        blackName: event.black_name,
        status: 'playing',
      }
    case 'move':
      return {
        ...s,
        moves: [...s.moves, event.san],
        evals: [...s.evals, event.analysis],
        clocks: clocksAt(event, now),
      }
    case 'engine_info':
      return { ...s, liveSearch: { side: event.side, ply: event.ply, info: event.info } }
    case 'uci_log':
      return { ...s, uciLines: appendLines(s.uciLines, event.lines) }
    case 'game_end':
      return { ...s, result: event.result, reason: event.reason, status: event.status }
  }
}
