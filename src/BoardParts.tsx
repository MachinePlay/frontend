import { memo, useEffect, useRef, useState } from 'react'
import type { Rating, RatingChange, Side } from './api'
import type { CapturedPiece } from './captured'
import { formatClock, formatRating } from './format'
import { ColorChip, RatingDelta } from './chips'

function CapturedPieces({ pieces }: { pieces: CapturedPiece[] }) {
  if (pieces.length === 0) return null
  return (
    <span className="cg-wrap captured-pieces">
      {pieces.map((p, i) => (
        <piece key={i} className={`${p.type} ${p.color}`} />
      ))}
    </span>
  )
}

/** The ticking clock owns its interval, so ten ticks a second re-render one
    span, not the board and move list. */
function Clock({
  base,
  since,
  ticking,
}: {
  base: number
  since: number
  ticking: boolean
}) {
  // Starts at `since`, so the server and the hydrating browser agree.
  const [now, setNow] = useState(since)

  useEffect(() => {
    if (!ticking) return
    const t = setInterval(() => setNow(Date.now()), 100)
    return () => clearInterval(t)
  }, [ticking])

  const seconds = ticking
    ? Math.max(0, base - Math.max(0, (now - since) / 1000))
    : base
  return (
    <span
      className={`num ml-auto shrink-0 rounded border px-2.5 py-0.5 text-[23px] font-medium leading-[30px] ${
        ticking
          ? 'border-fg bg-fg text-bg'
          : 'border-line bg-surface text-muted'
      }`}
    >
      {formatClock(seconds)}
    </span>
  )
}

export function PlayerBar({
  color,
  name,
  version,
  change,
  current,
  pieces,
  clock,
  since,
  active,
}: {
  color: Side
  name: string | null
  version: string | null
  change: RatingChange | null
  current: Rating | null
  pieces: CapturedPiece[]
  clock: number | null
  since: number
  active: boolean
}) {
  return (
    <div className="flex w-[calc(var(--eval-bars)+var(--board-size))] min-h-8 items-center gap-2.5 pl-[var(--eval-bars)] text-md">
      <ColorChip color={color} />
      <span className="min-w-0 truncate font-medium">{name ?? '—'}</span>
      {version && (
        <span className="num shrink-0 text-xs text-faint">{version}</span>
      )}
      {change ? (
        <span className="num shrink-0 text-meta text-muted">
          {Math.round(change.after)}{' '}
          <RatingDelta delta={change.after - change.before} />
        </span>
      ) : (
        current && (
          <span className="num shrink-0 text-meta text-muted">
            {formatRating(current)}
          </span>
        )
      )}
      <CapturedPieces pieces={pieces} />
      {clock !== null && <Clock base={clock} since={since} ticking={active} />}
    </div>
  )
}

const MoveRow = memo(function MoveRow({
  number,
  white,
  black,
  activeSide,
  bookPlies,
  onJump,
}: {
  number: number
  white: string
  black: string | undefined
  activeSide: Side | null
  bookPlies: number
  onJump: (ply: number) => void
}) {
  // Book moves are dimmed, so they aren't mistaken for an engine's choice.
  const cell = (ply: number, san: string, tone: string) => (
    <button
      type="button"
      onClick={() => onJump(ply)}
      title={ply <= bookPlies ? 'From the opening book' : undefined}
      className={`min-w-0 truncate rounded-[3px] px-1.5 py-0.5 text-left transition-colors ${
        activeSide === (ply % 2 ? 'white' : 'black')
          ? 'bg-fg text-bg'
          : `hover:bg-surface-2 ${ply <= bookPlies ? 'text-faint' : tone}`
      }`}
    >
      {san}
    </button>
  )
  return (
    <li
      data-active={activeSide !== null}
      className="grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)] items-center gap-1"
    >
      <span className="pr-1 text-right text-faint">{number}.</span>
      {cell(number * 2 - 1, white, 'text-fg')}
      {black !== undefined && cell(number * 2, black, 'text-muted')}
    </li>
  )
})

/** Its own component, so a ticking clock doesn't re-render it. */
export const MoveList = memo(function MoveList({
  moves,
  activePly,
  bookPlies,
  onJump,
}: {
  moves: string[]
  activePly: number
  bookPlies: number
  onJump: (ply: number) => void
}) {
  const listRef = useRef<HTMLOListElement | null>(null)

  // Not scrollIntoView: it scrolls the window too, dragging a phone's view off the board.
  useEffect(() => {
    const list = listRef.current
    const row = list?.querySelector('[data-active="true"]')
    if (!list || !row) return
    const l = list.getBoundingClientRect()
    const r = row.getBoundingClientRect()
    if (r.top < l.top) list.scrollTop += r.top - l.top
    else if (r.bottom > l.bottom) list.scrollTop += r.bottom - l.bottom
  }, [activePly, moves.length])

  if (moves.length === 0) {
    return <p className="p-3 text-sm text-faint">No moves yet</p>
  }
  return (
    <ol
      ref={listRef}
      className="num grid h-full grid-cols-1 content-start gap-x-3 gap-y-0.5 overflow-y-auto px-2.5 py-2 text-sm sm:grid-cols-2"
    >
      {Array.from({ length: Math.ceil(moves.length / 2) }, (_, i) => {
        const [white = '', black] = moves.slice(i * 2, i * 2 + 2)
        return (
          <MoveRow
            key={i}
            number={i + 1}
            white={white}
            black={black}
            bookPlies={bookPlies}
            activeSide={
              activePly === i * 2 + 1
                ? 'white'
                : activePly === i * 2 + 2
                  ? 'black'
                  : null
            }
            onJump={onJump}
          />
        )
      })}
    </ol>
  )
})

function Chevron({ dir, double }: { dir: 'left' | 'right'; double?: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={dir === 'right' ? 'rotate-180' : undefined}
    >
      <path d="M15 18l-6-6 6-6" />
      {double && <path d="M9 18l-6-6 6-6" />}
    </svg>
  )
}

/** Start / back / forward / end, like the arrow keys. */
export function MoveNav({
  activePly,
  plies,
  onJump,
}: {
  activePly: number
  plies: number
  onJump: (ply: number) => void
}) {
  const atStart = activePly <= 0
  const atEnd = activePly >= plies
  const steps = [
    { to: 0, title: 'Game start (↑)', off: atStart, icon: <Chevron dir="left" double /> },
    { to: activePly - 1, title: 'Previous move (←)', off: atStart, icon: <Chevron dir="left" /> },
    { to: activePly + 1, title: 'Next move (→)', off: atEnd, icon: <Chevron dir="right" /> },
    { to: plies, title: 'Game end (↓)', off: atEnd, icon: <Chevron dir="right" double /> },
  ]
  return (
    <div className="flex border-t border-line text-muted">
      {steps.map((s) => (
        <button
          key={s.title}
          type="button"
          title={s.title}
          aria-label={s.title}
          disabled={s.off}
          onClick={() => onJump(s.to)}
          className="flex flex-1 items-center justify-center py-2.5 transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-30 disabled:hover:bg-transparent"
        >
          {s.icon}
        </button>
      ))}
    </div>
  )
}

function FlipIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  )
}

export function FlipButton({ onFlip }: { onFlip: () => void }) {
  return (
    <button
      type="button"
      onClick={onFlip}
      aria-label="Flip board"
      title="Flip board"
      className="absolute -right-2.5 -top-2.5 z-10 flex h-[30px] w-[30px] items-center justify-center rounded-full border border-line-strong bg-surface text-fg transition-colors hover:bg-surface-2"
    >
      <FlipIcon />
    </button>
  )
}
