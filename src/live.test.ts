import { describe, expect, it } from 'vitest'
import type { LiveStreamEvent } from './api'
import { game } from './fixtures'
import { applyLiveEvent, missedMove } from './live'

type Event = LiveStreamEvent['event']
const on = (game_id: string, event: Event): LiveStreamEvent => ({ game_id, event })

const move = (ply: number, san: string): Event => ({
  type: 'move',
  ply,
  uci: '',
  san,
  fen: `after ${san}`,
  white_clock: 29,
  black_clock: 30,
  analysis: {
    depth: 10,
    seldepth: null,
    score_cp: 25,
    score_mate: null,
    nodes: null,
    nps: null,
    time_ms: null,
    pv: [],
  },
})

describe('applyLiveEvent', () => {
  it('adds a started game in front', () => {
    const games = [game('old')]
    const next = applyLiveEvent(
      games,
      on('new', { type: 'game_start', white_name: 'a', black_name: 'b' }),
    )
    expect(next.map((g) => g.id)).toEqual(['new', 'old'])
    expect(next[0]?.white_name).toBe('a')
  })

  it('appends the next move with its score, and skips one it has', () => {
    const games = [game('g', { moves: ['e4'] })]
    const next = applyLiveEvent(games, on('g', move(1, 'e5')))
    expect(next[0]?.moves).toEqual(['e4', 'e5'])
    expect(next[0]?.score).toEqual({ cp: -25, mate: null })
    expect(applyLiveEvent(games, on('g', move(0, 'e4')))).toBe(games)
  })

  it('ends a game', () => {
    const games = [game('g')]
    const [ended] = applyLiveEvent(
      games,
      on('g', { type: 'game_end', result: '0-1', pgn: null, status: 'ended', reason: 'mate' }),
    )
    expect(ended).toMatchObject({ status: 'ended', result: '0-1', reason: 'mate' })
    expect(ended?.ended_at).not.toBeNull()
  })

  it('ignores events of games it lacks', () => {
    const games = [game('g')]
    expect(applyLiveEvent(games, on('other', move(0, 'e4')))).toBe(games)
  })
})

describe('missedMove', () => {
  it('notices a gap', () => {
    const games = [game('g', { moves: ['e4'] })]
    expect(missedMove(games, on('g', move(1, 'e5')))).toBe(false)
    expect(missedMove(games, on('g', move(2, 'Nf3')))).toBe(true)
  })
})
