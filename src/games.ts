import type { EngineOut, GameOut, Rating, RatingCategory } from './api'
import { RATING_CATEGORIES, formatResult } from './format'
import { DEFAULT_TC, ratingCategory } from './tc'

export type Outcome = 'W' | 'D' | 'L' | 'live'

/** How `engineId` fared in `game`; null for an aborted or unfinished one. */
export function outcomeFor(
  game: Pick<GameOut, 'white_id' | 'black_id' | 'status' | 'result'>,
  engineId: string,
): Outcome | null {
  if (game.status === 'playing') return 'live'
  if (game.status !== 'ended') return null
  if (game.result === '1/2-1/2') return 'D'
  const won =
    (game.result === '1-0' && game.white_id === engineId) ||
    (game.result === '0-1' && game.black_id === engineId)
  const lost =
    (game.result === '0-1' && game.white_id === engineId) ||
    (game.result === '1-0' && game.black_id === engineId)
  return won ? 'W' : lost ? 'L' : null
}

export const resultText = (game: Pick<GameOut, 'status' | 'result'>): string =>
  game.status === 'ended' ? formatResult(game.result) : ''

export const moveNumber = (plies: number): number =>
  Math.max(1, Math.ceil(plies / 2))

/** The best-rated category, for showing one rating where there's room for one. */
export function primaryRating(ratings: {
  [key in RatingCategory]?: Rating
}): [RatingCategory, Rating] | null {
  let best: [RatingCategory, Rating] | null = null
  for (const [cat, r] of Object.entries(ratings) as [RatingCategory, Rating][]) {
    if (!best || r.games > best[1].games) best = [cat, r]
  }
  return best
}

/** Rated engines in `category`, best first. */
export function leaderboard(
  engines: EngineOut[],
  category: RatingCategory,
): { engine: EngineOut; rating: Rating }[] {
  return engines
    .flatMap((engine) => {
      const rating = engine.ratings[category]
      return rating ? [{ engine, rating }] : []
    })
    .sort((a, b) => b.rating.mu - a.rating.mu)
}

/** The category most engines are rated in, or else the default time control's. */
export function busiestCategory(engines: EngineOut[]): RatingCategory {
  const rated = (c: RatingCategory) => engines.filter((e) => e.ratings[c]).length
  return RATING_CATEGORIES.reduce(
    (best, c) => (rated(c) > rated(best) ? c : best),
    ratingCategory(DEFAULT_TC),
  )
}
