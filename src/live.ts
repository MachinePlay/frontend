import { START_FEN, type GameOut, type LiveStreamEvent, type SearchInfo } from './api'
import { toWhite } from './eval'

const scoreAt = (info: SearchInfo | null | undefined, ply: number) =>
  toWhite(info, ply % 2 === 0 ? 'white' : 'black')

/** The latest scored search in White's frame, as GameOut's `score` carries it. */
export function latestScore(evals: (SearchInfo | null)[]): GameOut['score'] {
  for (let ply = evals.length - 1; ply >= 0; ply--) {
    const score = scoreAt(evals[ply], ply)
    if (score) return score
  }
  return null
}

function freshGame(id: string, partial: Partial<GameOut>): GameOut {
  return {
    id,
    white_id: '',
    black_id: '',
    white_name: '',
    black_name: '',
    // Live events don't carry versions or tc; '' renders as "no version tag"
    // and hides the tc. Nothing shows a live card's category.
    white_version_name: '',
    black_version_name: '',
    white_version_id: '',
    black_version_id: '',
    tc: '',
    white_memory_mb: 0,
    black_memory_mb: 0,
    white_options: [],
    black_options: [],
    rating_category: 'bullet',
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
    runner_id: null,
    tournament_id: null,
    tournament_name: null,
    tournament_seq: null,
    rated: false,
    white_rating: null,
    black_rating: null,
    book: null,
    book_plies: 0,
    score: null,
    ...partial,
  }
}

/** A move past the board shown: the stream missed one. */
export function missedMove(games: GameOut[], { game_id, event }: LiveStreamEvent): boolean {
  if (event.type !== 'move') return false
  const game = games.find((g) => g.id === game_id)
  return game !== undefined && event.ply > game.moves.length
}

/** Merge one /stream/live event into the home page's game list. */
export function applyLiveEvent(
  games: GameOut[],
  { game_id, event }: LiveStreamEvent,
): GameOut[] {
  const game = games.find((g) => g.id === game_id)
  const replaced = (next: GameOut) => games.map((g) => (g === game ? next : g))

  if (event.type === 'game_start') {
    const names = { white_name: event.white_name, black_name: event.black_name }
    if (!game) return [freshGame(game_id, names), ...games]
    return replaced({ ...game, ...names, status: 'playing', result: null, ended_at: null })
  }

  if (event.type === 'snapshot') {
    const update: Partial<GameOut> = {
      white_name: event.white_name,
      black_name: event.black_name,
      fen: event.fen,
      moves: event.moves,
      status: event.status,
      result: event.result,
      white_clock: event.white_clock,
      black_clock: event.black_clock,
    }
    update.score = latestScore(event.evals)
    if (!game) return [freshGame(game_id, update), ...games]
    return replaced({ ...game, ...update })
  }

  if (!game) return games

  if (event.type === 'move') {
    // One the list's fetch already had.
    if (event.ply !== game.moves.length) return games
    const score = scoreAt(event.analysis, game.moves.length)
    return replaced({
      ...game,
      ...(score && { score }),
      fen: event.fen,
      moves: [...game.moves, event.san],
      white_clock: event.white_clock,
      black_clock: event.black_clock,
    })
  }

  if (event.type === 'game_end') {
    return replaced({
      ...game,
      status: event.status,
      result: event.result,
      reason: event.reason,
      ended_at: new Date().toISOString(),
    })
  }

  return games
}
