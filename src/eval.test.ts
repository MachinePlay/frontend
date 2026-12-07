import { describe, expect, it } from 'vitest'
import type { SearchInfo } from './api'
import { barFill, evalsAt, formatEval, pvSan, toWhite } from './eval'
import { START_FEN } from './api'

const info = (score: Partial<SearchInfo>): SearchInfo => ({
  depth: null,
  seldepth: null,
  score_cp: null,
  score_mate: null,
  nodes: null,
  nps: null,
  time_ms: null,
  pv: [],
  ...score,
})

describe('toWhite', () => {
  it("flips Black's scores into White's frame", () => {
    expect(toWhite(info({ score_cp: 30 }), 'white')).toEqual({ cp: 30, mate: null })
    expect(toWhite(info({ score_cp: 30 }), 'black')).toEqual({ cp: -30, mate: null })
    expect(toWhite(info({ score_mate: 3 }), 'black')).toEqual({ cp: null, mate: -3 })
  })

  it('has nothing without a score', () => {
    expect(toWhite(null, 'white')).toBeNull()
    expect(toWhite(info({ depth: 12 }), 'white')).toBeNull()
  })
})

describe('formatEval', () => {
  it('shows pawns and mates', () => {
    expect(formatEval({ cp: 125, mate: null })).toBe('+1.25')
    expect(formatEval({ cp: -40, mate: null })).toBe('-0.40')
    expect(formatEval({ cp: null, mate: -2 })).toBe('-M2')
    expect(formatEval(null)).toBe('—')
  })
})

describe('barFill', () => {
  it('is even without an eval and full for a mate', () => {
    expect(barFill(null)).toBe(0.5)
    expect(barFill({ cp: null, mate: 4 })).toBe(1)
    expect(barFill({ cp: null, mate: -4 })).toBe(0)
    expect(barFill({ cp: 300, mate: null })).toBeGreaterThan(0.7)
  })
})

describe('pvSan', () => {
  it('stops at the first illegal move', () => {
    expect(pvSan(START_FEN, ['e2e4', 'e7e5', 'e1e3', 'g1f3'])).toEqual(['e4', 'e5'])
  })
})

describe('evalsAt', () => {
  it("finds each side's latest search before the ply", () => {
    const evals = [info({ score_cp: 1 }), null, info({ score_cp: 3 }), info({ score_cp: 4 })]
    const { white, black } = evalsAt(evals, 3)
    expect(white?.ply).toBe(2)
    expect(black).toBeNull()
    expect(evalsAt(evals, 4).black?.ply).toBe(3)
  })
})
