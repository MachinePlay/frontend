import { START_FEN, type Game, type LiveStreamEvent, type SearchInfo } from './api'
import { toWhite } from './eval'

const scoreAt = (info: SearchInfo | null | undefined, ply: number) =>
  toWhite(info, ply % 2 === 0 ? 'white' : 'black')

/** The latest scored search in White's frame, as GameOut's `score` carries it. */
export function latestScore(evals: (SearchInfo | null)[]): Game['score'] {
  for (let ply = evals.length - 1; ply >= 0; ply--) {
    const score = scoreAt(evals[ply], ply)
    if (score) return score
  }
  return null
}

function freshGame(id: string, partial: Partial<Game>): Game {
  return {
    id,
    white_id: '',
    black_id: '',
    white_name: '',
    black_name: '',
    // Live events don't carry versions or tc; '' renders as "no version tag"
    // and hides the tc.
    white_version_name: '',
    black_version_name: '',
    white_version_id: '',
    black_version_id: '',
    tc: '',
    creator_id: '',
    status: 'playing',
    result: null,
    reason: null,
    moves: [],
    fen: START_FEN,
    white_clock: 0,
    black_clock: 0,
    created_at: new Date().toISOString(),
    ended_at: null,
    ...partial,
  }
}

function replaceAt(games: Game[], idx: number, game: Game): Game[] {
  const next = [...games]
  next[idx] = game
  return next
}

/** Merge one /stream/live event into the home page's game list. */
/** A move past the board shown: the stream missed one. */
export function missedMove(games: Game[], { game_id, event }: LiveStreamEvent): boolean {
  if (event.type !== 'move') return false
  const game = games.find((g) => g.id === game_id)
  return game !== undefined && event.ply > game.moves.length
}

export function applyLiveEvent(
  games: Game[],
  { game_id, event }: LiveStreamEvent,
): Game[] {
  const idx = games.findIndex((g) => g.id === game_id)

  if (event.type === 'game_start') {
    const names = { white_name: event.white_name, black_name: event.black_name }
    if (idx < 0) return [freshGame(game_id, names), ...games]
    return replaceAt(games, idx, {
      ...games[idx],
      ...names,
      status: 'playing',
      result: null,
      ended_at: null,
    })
  }

  if (event.type === 'snapshot') {
    const update: Partial<Game> = {
      white_name: event.white_name,
      black_name: event.black_name,
      fen: event.fen,
      moves: event.moves,
      status: event.status,
      result: event.result,
      white_clock: event.white_clock,
      black_clock: event.black_clock,
    }
    if (event.evals) update.score = latestScore(event.evals)
    if (idx < 0) return [freshGame(game_id, update), ...games]
    return replaceAt(games, idx, { ...games[idx], ...update })
  }

  if (idx < 0) return games

  if (event.type === 'move') {
    // One the list's fetch already had.
    if (event.ply !== games[idx].moves.length) return games
    const score = scoreAt(event.analysis, games[idx].moves.length)
    return replaceAt(games, idx, {
      ...games[idx],
      ...(score && { score }),
      fen: event.fen,
      moves: [...games[idx].moves, event.san],
      white_clock: event.white_clock,
      black_clock: event.black_clock,
    })
  }

  if (event.type === 'game_end') {
    return replaceAt(games, idx, {
      ...games[idx],
      status: event.status ?? 'ended',
      result: event.result,
      reason: event.reason ?? null,
      ended_at: new Date().toISOString(),
    })
  }

  return games
}
