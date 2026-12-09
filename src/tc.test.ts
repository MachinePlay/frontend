import { describe, expect, it } from 'vitest'
import { estimateGameSeconds, estimateTournamentSeconds, formatTc, ratingCategory } from './tc'

describe('formatTc', () => {
  it('uses minutes when whole', () => {
    expect(formatTc('180+2')).toBe('3+2')
    expect(formatTc('30+0.3')).toBe('30s+0.3')
    expect(formatTc('10+0')).toBe('10s')
    expect(formatTc('60')).toBe('1')
  })
})

describe('ratingCategory', () => {
  it("matches the backend's cut-offs", () => {
    expect(ratingCategory('10+0.1')).toBe('ultrabullet')
    expect(ratingCategory('60+1')).toBe('bullet')
    expect(ratingCategory('300+3')).toBe('blitz')
    expect(ratingCategory('600+5')).toBe('rapid')
    expect(ratingCategory('1800+20')).toBe('classical')
  })
})

describe('estimates', () => {
  it('scale with the time control and the slots', () => {
    expect(estimateGameSeconds('60+1')).toBe(2 * (60 + 40) + 10)
    expect(estimateTournamentSeconds(10, '60+1', 2)).toBe(5 * 210)
    expect(estimateTournamentSeconds(0, '60+1', 2)).toBeNull()
  })
})
