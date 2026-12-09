import type { RatingCategory } from './api'
import {
  BLITZ_UNDER_SECONDS,
  BULLET_UNDER_SECONDS,
  CATEGORY_MOVES,
  ETA_MOVES_PER_SIDE,
  ETA_STARTUP_SECONDS,
  RAPID_UNDER_SECONDS,
  ULTRABULLET_UNDER_SECONDS,
} from './mirrors'

// "base+inc" in seconds, shared by the new-game and new-tournament forms.
export const TC_PRESETS = [
  { value: '10+0.1', label: '10s + 0.1' },
  { value: '30+0.3', label: '30s + 0.3' },
  { value: '60+1', label: '1m + 1' },
  { value: '180+2', label: '3m + 2' },
  { value: '300+3', label: '5m + 3' },
  { value: '600+5', label: '10m + 5' },
  { value: '1800+20', label: '30m + 20' },
]

export const DEFAULT_TC = '30+0.3'

/** "180+2" → "3+2", "30+0.3" → "30s+0.3", "10+0" → "10s". */
export function formatTc(tc: string): string {
  const [base, inc] = tc.split('+')
  const seconds = Number(base)
  const head = seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60}` : `${base}s`
  return inc && Number(inc) !== 0 ? `${head}+${inc}` : head
}

// The backend's `category` (app/ratings/service.py), for the tournament form.
export function ratingCategory(tc: string): RatingCategory {
  const [base, inc] = tc.split('+')
  const estimate = Number(base) + CATEGORY_MOVES * Number(inc ?? 0)
  if (estimate < ULTRABULLET_UNDER_SECONDS) return 'ultrabullet'
  if (estimate < BULLET_UNDER_SECONDS) return 'bullet'
  if (estimate < BLITZ_UNDER_SECONDS) return 'blitz'
  if (estimate < RAPID_UNDER_SECONDS) return 'rapid'
  return 'classical'
}

// The backend's `estimate_game_seconds` (app/tournaments/standings.py).
export function estimateGameSeconds(tc: string): number {
  const [base, inc] = tc.split('+')
  return (
    2 * (Number(base) + ETA_MOVES_PER_SIDE * Number(inc ?? 0)) +
    ETA_STARTUP_SECONDS
  )
}

export function estimateTournamentSeconds(
  games: number,
  tc: string,
  slots: number,
): number | null {
  if (games <= 0 || slots <= 0) return null
  return (games * estimateGameSeconds(tc)) / slots
}
