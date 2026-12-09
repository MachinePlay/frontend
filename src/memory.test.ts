import { describe, expect, it } from 'vitest'
import { defaultMemory, memoryShortfall, type RunnerOut } from './api'

const runner = (engine_memory_mb: number | null): RunnerOut => ({
  runner_id: 'r',
  name: 'box',
  description: '',
  owner_login: 'ada',
  online: true,
  draining: false,
  max_games: 1,
  engine_memory_mb,
  active_games: 0,
  last_seen_at: null,
  hardware: null,
  protocol: null,
  version: null,
  telemetry: null,
  games_played: 0,
})

describe('defaultMemory', () => {
  it('gives each engine half the runner, up to the default', () => {
    expect(defaultMemory(runner(256))).toBe(128)
    expect(defaultMemory(runner(16384))).toBe(256)
    expect(defaultMemory(runner(null))).toBe(256)
    expect(defaultMemory(undefined)).toBe(256)
    expect(defaultMemory(runner(32))).toBe(64)
  })
})

describe('memoryShortfall', () => {
  it('says why a game is too big for the runner', () => {
    expect(memoryShortfall(runner(600), 600)).toBeNull()
    expect(memoryShortfall(runner(600), 768)).toContain('768 MB')
    expect(memoryShortfall(runner(null), 99999)).toBeNull()
  })
})
