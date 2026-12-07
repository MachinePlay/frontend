import type { Rating, RatingCategory, Side } from './api'
import { formatDelta, formatRating, plural, RATING_CATEGORIES } from './format'
import type { Outcome } from './games'
import { deltaTone } from './styles'

export function RatingChip({
  category,
  rating,
}: {
  category: RatingCategory
  rating: Rating
}) {
  return (
    <span
      title={`${rating.games} rated ${plural(rating.games, 'game')}`}
      className="inline-flex items-baseline gap-[5px] rounded border border-line bg-surface px-[7px] py-0.5 text-xs"
    >
      <span className="text-faint">{category}</span>
      <span className="num">{formatRating(rating)}</span>
      <span className="num text-faint">±{Math.round(rating.phi)}</span>
    </span>
  )
}

/** One chip per category the version has rated games in. */
export function RatingChips({
  ratings,
}: {
  ratings: { [key in RatingCategory]?: Rating }
}) {
  const rated = RATING_CATEGORIES.filter((c) => ratings[c])
  if (rated.length === 0) return <span className="text-xs text-faint">Unrated</span>
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {rated.map((c) => (
        <RatingChip key={c} category={c} rating={ratings[c]!} />
      ))}
    </span>
  )
}

export function RatingDelta({
  delta,
  className = '',
}: {
  delta: number
  className?: string
}) {
  return (
    <span className={`num ${deltaTone(delta)} ${className}`}>
      {formatDelta(delta)}
    </span>
  )
}

const OUTCOME_STYLE: Record<Outcome, string> = {
  W: 'bg-win/16 text-win',
  D: 'bg-line text-muted',
  L: 'bg-loss/16 text-loss',
  live: 'bg-accent/18 text-accent',
}

export function ResultBadge({ outcome }: { outcome: Outcome }) {
  return (
    <span
      className={`num flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded text-xs font-semibold ${OUTCOME_STYLE[outcome]}`}
    >
      {outcome === 'live' ? '•' : outcome}
    </span>
  )
}

/** The small square that says which colour a player has. */
export function ColorChip({ color }: { color: Side }) {
  return (
    <span
      aria-label={color}
      className={`h-2.5 w-2.5 shrink-0 rounded-[2px] border border-faint ${
        color === 'white' ? 'bg-fg' : 'bg-bg'
      }`}
    />
  )
}

/** "W"/"B" label for an engine's eval bar and search. */
export function SideChip({
  side,
  wide = false,
}: {
  side: Side
  wide?: boolean
}) {
  return (
    <span
      className={`shrink-0 rounded-[2px] border border-line-strong text-center text-[10px] font-medium leading-4 ${
        wide ? 'w-4' : 'w-3.5'
      } ${side === 'white' ? 'bg-fg text-bg' : 'bg-bg text-fg'}`}
    >
      {side === 'white' ? 'W' : 'B'}
    </span>
  )
}
