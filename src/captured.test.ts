import { describe, expect, it } from 'vitest'
import { START_FEN } from './api'
import { captured } from './captured'

describe('captured', () => {
  it('is empty at the start', () => {
    expect(captured(START_FEN)).toEqual({ byWhite: [], byBlack: [] })
  })

  it('nets out trades', () => {
    // White has taken a knight and a pawn, Black a pawn.
    const fen = 'r1bqkbnr/ppp1pppp/8/8/8/8/PPP1PPPP/RNBQKBNR w KQkq - 0 4'
    expect(captured(fen)).toEqual({
      byWhite: [{ type: 'knight', color: 'black' }],
      byBlack: [],
    })
  })
})
