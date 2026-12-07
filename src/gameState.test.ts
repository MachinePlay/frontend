import { describe, expect, it } from 'vitest'
import type { SseStreamResponse, UciLine } from './api'
import {
  EMPTY_GAME,
  UCI_LIMIT,
  appendLines,
  applyGameEvent,
  type GameState,
} from './gameState'

const line = (text: string): UciLine => ({ side: 'white', sent: true, text, ply: 0 })

const playing: GameState = { ...EMPTY_GAME, status: 'playing', moves: ['e4'], evals: [null] }

describe('appendLines', () => {
  it('numbers on from the last line and keeps the newest', () => {
    const log = appendLines([], [line('uci'), line('isready')])
    expect(appendLines(log, [line('go')]).map((l) => l.seq)).toEqual([0, 1, 2])
    const full = appendLines([], Array.from({ length: UCI_LIMIT + 5 }, (_, i) => line(`${i}`)))
    expect(full).toHaveLength(UCI_LIMIT)
    expect(full[0]?.seq).toBe(5)
  })
})

describe('applyGameEvent', () => {
  const apply = (s: GameState, event: SseStreamResponse) => applyGameEvent(s, event, 1000)

  it('appends a move and restamps the clocks', () => {
    const next = apply(playing, {
      type: 'move',
      ply: 1,
      uci: 'e7e5',
      san: 'e5',
      fen: '',
      white_clock: 28,
      black_clock: 29,
      analysis: null,
    })
    expect(next.moves).toEqual(['e4', 'e5'])
    expect(next.evals).toEqual([null, null])
    expect(next.clocks).toEqual({ white: 28, black: 29, updatedAt: 1000 })
  })

  it('starts over on game_start and replaces on a snapshot', () => {
    const withLog = { ...playing, uciLines: appendLines([], [line('uci')]) }
    expect(
      apply(withLog, { type: 'game_start', white_name: 'a', black_name: 'b' }),
    ).toMatchObject({ moves: [], uciLines: [], whiteName: 'a', status: 'playing' })
    const snap = apply(withLog, {
      type: 'snapshot',
      fen: '',
      ply: 2,
      white_name: 'a',
      black_name: 'b',
      moves: ['d4', 'd5'],
      evals: [null, null],
      white_clock: 20,
      black_clock: 21,
      status: 'playing',
      result: null,
    })
    expect(snap).toMatchObject({ moves: ['d4', 'd5'], uciLines: [] })
  })

  it('records the search, the log and the end', () => {
    const info = { side: 'black', ply: 1 } as const
    const searching = apply(playing, {
      type: 'engine_info',
      ...info,
      info: {
        depth: 5,
        seldepth: null,
        score_cp: 10,
        score_mate: null,
        nodes: null,
        nps: null,
        time_ms: null,
        pv: [],
      },
    })
    expect(searching.liveSearch).toMatchObject(info)
    expect(apply(playing, { type: 'uci_log', lines: [line('go')] }).uciLines).toHaveLength(1)
    expect(
      apply(playing, { type: 'game_end', result: '1-0', pgn: null, status: 'ended', reason: 'mate' }),
    ).toMatchObject({ status: 'ended', result: '1-0', reason: 'mate' })
  })
})
