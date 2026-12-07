import { useMemo, useState } from 'react'
import type { Key } from '@lichess-org/chessground/types'
import { Chess } from 'chess.js'
import { START_FEN } from './api'

/** A board after some number of plies, plus the squares the last move joined. */
export type Position = { fen: string; from?: Key; to?: Key }

type Cache = { moves: string[]; positions: Position[]; chess: Chess }

const freshCache = (): Cache => ({
  moves: [],
  positions: [{ fen: START_FEN }],
  chess: new Chess(),
})

/** `positions[ply]`, index 0 being the start. Extended in place as moves
    arrive: a full replay costs ~50ms by 400 plies. */
export function usePositions(moves: string[]): Position[] {
  const [cache] = useState(freshCache)

  return useMemo(() => {
    const reusable =
      moves.length >= cache.moves.length &&
      cache.moves.every((m, i) => m === moves[i])
    if (!reusable) Object.assign(cache, freshCache())

    for (const san of moves.slice(cache.moves.length)) {
      let move
      try {
        move = cache.chess.move(san)
      } catch {
        break // illegal SAN: stop extending, callers clamp to what we have
      }
      cache.moves.push(san)
      cache.positions.push({
        fen: cache.chess.fen(),
        from: move.from,
        to: move.to,
      })
    }
    return cache.positions
  }, [moves, cache])
}

/** The position after `ply` plies, or the last one a short line reached (a
    move that failed to parse). */
export const positionAt = (positions: Position[], ply: number): Position =>
  positions[Math.min(ply, positions.length - 1)] ?? { fen: START_FEN }
