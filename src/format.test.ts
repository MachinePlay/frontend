import { describe, expect, it } from 'vitest'
import {
  capitalize,
  formatClock,
  formatDelta,
  formatDuration,
  formatRating,
  formatResult,
  plural,
} from './format'

describe('format', () => {
  it('pluralizes', () => {
    expect(`1 ${plural(1, 'game')}`).toBe('1 game')
    expect(`0 ${plural(0, 'game')}`).toBe('0 games')
    expect(plural(2, 'person', 'people')).toBe('people')
  })

  it('capitalizes, empty strings included', () => {
    expect(capitalize('rated')).toBe('Rated')
    expect(capitalize('')).toBe('')
  })

  it('typesets results', () => {
    expect(formatResult('1/2-1/2')).toBe('½–½')
    expect(formatResult('0-1')).toBe('0–1')
    expect(formatResult('*')).toBe('')
  })

  it('marks provisional ratings', () => {
    expect(formatRating({ mu: 1500.4, phi: 350, sigma: 0.06, games: 0 })).toBe('1500?')
    expect(formatRating({ mu: 1820.6, phi: 60, sigma: 0.06, games: 40 })).toBe('1821')
  })

  it('formats deltas, clocks and durations', () => {
    expect(formatDelta(4.6)).toBe('+5')
    expect(formatDelta(-3)).toBe('−3')
    expect(formatDelta(0.2)).toBe('±0')
    expect(formatClock(75.9)).toBe('1:15')
    expect(formatClock(9.25)).toBe('9.3')
    expect(formatDuration(20)).toBe('<1m')
    expect(formatDuration(9600)).toBe('2h 40m')
    expect(formatDuration(3 * 86400)).toBe('3d')
  })
})
