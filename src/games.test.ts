import { describe, expect, it } from 'vitest'
import { engine, game, rating } from './fixtures'
import { busiestCategory, leaderboard, outcomeFor, primaryRating } from './games'

describe('outcomeFor', () => {
  it("reads the result from the engine's side", () => {
    const ended = game('g', { status: 'ended', result: '1-0' })
    expect(outcomeFor(ended, 'w')).toBe('W')
    expect(outcomeFor(ended, 'b')).toBe('L')
    expect(outcomeFor({ ...ended, result: '1/2-1/2' }, 'b')).toBe('D')
    expect(outcomeFor(game('g'), 'w')).toBe('live')
    expect(outcomeFor({ ...ended, status: 'aborted' }, 'w')).toBeNull()
  })
})

describe('ratings', () => {
  const a = engine('a', { ratings: { blitz: rating(1600), bullet: rating(1500, 50) } })
  const b = engine('b', { ratings: { blitz: rating(1700) } })
  const c = engine('c')

  it('ranks the rated engines of a category', () => {
    expect(leaderboard([a, b, c], 'blitz').map((row) => row.engine.id)).toEqual(['b', 'a'])
    expect(leaderboard([a, b, c], 'rapid')).toEqual([])
  })

  it('picks the category with the most rated engines, or games', () => {
    expect(busiestCategory([a, b, c])).toBe('blitz')
    expect(busiestCategory([c])).toBe('bullet')
    expect(primaryRating(a.ratings)?.[0]).toBe('bullet')
    expect(primaryRating({})).toBeNull()
  })
})
