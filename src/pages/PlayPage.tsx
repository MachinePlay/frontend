import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import type { Config } from '@lichess-org/chessground/config'
import type { Key } from '@lichess-org/chessground/types'
import { Chess } from 'chess.js'
import { errorMessage } from '../useAction'
import {
  isNotFound,
  newHumanGame,
  playMove,
  playUrl,
  resignGame,
  retryMove,
  takeBack,
  type HumanGameOut,
  type Side,
} from '../api'
import { useAuth } from '../auth-context'
import { FlipButton, MoveList, MoveNav, PlayerBar } from '../BoardParts'
import { captured } from '../captured'
import { Chessground } from '../Chessground'
import { EvalBar } from '../EvalBar'
import { evalsAt, formatEval, toWhite } from '../eval'
import { capitalize, formatResult } from '../format'
import { GameDebug } from '../GameDebug'
import { EngineSearch, EvalGraph } from '../GameLines'
import { button, panel } from '../styles'
import { ConfirmButton, Segmented, Switch, Tabs } from '../controls'
import { ErrorText, LiveDot, Loading, LoadError, Page, StatusDot } from '../ui'
import type { LiveSearch, LoggedLine } from '../gameState'
import { useHumanGame } from '../useHumanGame'
import { usePlyNav } from '../usePlyNav'
import { positionAt, usePositions } from '../usePositions'
import NotFound from './NotFound'
import type { Route } from './+types/PlayPage'
import { pageMeta, siteTitle } from '../meta'

const TABS = [
  { value: 'moves', label: 'Moves' },
  { value: 'graph', label: 'Eval graph' },
  { value: 'log', label: 'UCI log' },
] as const
type Tab = (typeof TABS)[number]['value']

const SIDES = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
] as const

const PROMOTIONS = [
  { letter: 'q', name: 'queen' },
  { letter: 'r', name: 'rook' },
  { letter: 'b', name: 'bishop' },
  { letter: 'n', name: 'knight' },
] as const

const other = (side: Side): Side => (side === 'white' ? 'black' : 'white')

/** Room for one eval bar or none, and a board that fits the screen whole. */
const boardStyle = (details: boolean) =>
  ({
    '--eval-bars': details ? '26px' : '0px',
    '--board-size':
      'min(calc(100vw - 2rem - 26px), calc(100dvh - 15rem), 560px)',
  }) as CSSProperties

function legalDests(chess: Chess): Map<Key, Key[]> {
  const dests = new Map<Key, Key[]>()
  for (const { from, to } of chess.moves({ verbose: true })) {
    dests.set(from, [...(dests.get(from) ?? []), to])
  }
  return dests
}

function PromotionPicker({
  side,
  onPick,
  onCancel,
}: {
  side: Side
  onPick: (letter: string) => void
  onCancel: () => void
}) {
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center rounded-[3px] bg-black/50"
      onClick={onCancel}
    >
      <div className="cg-wrap captured-pieces gap-1 rounded-lg border border-line-strong bg-[var(--board-light)] p-2">
        {PROMOTIONS.map(({ letter, name }) => (
          <button
            key={letter}
            type="button"
            aria-label={`Promote to ${name}`}
            onClick={(e) => {
              e.stopPropagation()
              onPick(letter)
            }}
            className="rounded p-1.5 transition-colors hover:bg-[var(--board-dark)] [&_piece]:!h-14 [&_piece]:!w-14"
          >
            <piece className={`${name} ${side}`} />
          </button>
        ))}
      </div>
    </div>
  )
}

function Status({
  game,
  connected,
  isOwner,
}: {
  game: HumanGameOut
  connected: boolean
  isOwner: boolean
}) {
  const humanToMove =
    game.human_side === (game.moves.length % 2 === 0 ? 'white' : 'black')
  let body: ReactNode
  if (game.status !== 'playing') {
    body = (
      <span>
        <span className="num font-medium">{formatResult(game.result)}</span>{' '}
        {capitalize(game.reason ?? '')}
      </span>
    )
  } else if (!connected) {
    body = <span className="text-muted">Reconnecting…</span>
  } else if (!game.online) {
    body = (
      <span className="text-muted">
        Paused: the engine is not connected.
        {isOwner && (
          <>
            {' '}
            Run <code className="font-mono text-fg">machineplay play</code> in{' '}
            <code className="font-mono text-fg">{game.engine_name}</code> again
            to resume.
          </>
        )}
      </span>
    )
  } else if (game.error) {
    const [summary = '', ...rest] = game.error.split('\n')
    body = (
      <div className="flex flex-col gap-2">
        <span className="break-words text-loss">{capitalize(summary)}</span>
        {rest.length > 0 && (
          <pre className="num max-h-48 overflow-auto whitespace-pre-wrap break-words text-xs text-muted">
            {rest.join('\n')}
          </pre>
        )}
        {isOwner && (
          <span className="text-meta text-muted">
            Fix the engine, then retry: the command restarts on this position.
          </span>
        )}
      </div>
    )
  } else if (game.thinking) {
    body = (
      <span className="flex items-center gap-2 text-accent">
        <LiveDot /> {game.engine_name} is thinking
      </span>
    )
  } else {
    body = (
      <span>
        {isOwner && humanToMove ? 'Your move' : `${game.owner_login} to move`}
      </span>
    )
  }
  return (
    <div className={`${panel} px-4 py-3 text-sm`} aria-live="polite">
      {body}
    </div>
  )
}

function Controls({
  game,
  act,
}: {
  game: HumanGameOut
  act: (action: () => Promise<unknown>) => Promise<void>
}) {
  const navigate = useNavigate()
  const [side, setSide] = useState<Side>(
    game.status === 'playing' ? game.human_side : other(game.human_side),
  )
  const playing = game.status === 'playing'
  const humanToMove =
    game.human_side === (game.moves.length % 2 === 0 ? 'white' : 'black')
  const startNew = async () =>
    navigate(playUrl(await newHumanGame(game.id, side)))

  return (
    <div className="flex flex-col gap-3">
      {playing && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={game.error ? button.primary : button.small}
            disabled={!game.online || (humanToMove && game.moves.length === 0)}
            title="Restart the engine and search its last position again"
            onClick={() => void act(() => retryMove(game.id))}
          >
            Retry move
          </button>
          <button
            type="button"
            className={button.small}
            disabled={game.moves.length < (humanToMove ? 2 : 1)}
            onClick={() => void act(() => takeBack(game.id))}
          >
            Take back
          </button>
          <ConfirmButton
            label="Resign"
            confirmLabel="Really resign?"
            busyLabel="Resigning…"
            onConfirm={() => resignGame(game.id)}
          />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          label="Your color in a new game"
          options={SIDES}
          value={side}
          onChange={setSide}
        />
        {playing && game.moves.length > 0 ? (
          <ConfirmButton
            label="New game"
            confirmLabel="Abandon this one?"
            busyLabel="Starting…"
            onConfirm={startNew}
          />
        ) : (
          <button
            type="button"
            className={playing ? button.small : button.primary}
            onClick={() => void act(startNew)}
          >
            New game
          </button>
        )}
      </div>
    </div>
  )
}

function PlayView({
  game,
  connected,
  liveSearch,
  uciLines,
}: {
  game: HumanGameOut
  connected: boolean
  liveSearch: LiveSearch | null
  uciLines: LoggedLine[]
}) {
  const { user } = useAuth()
  const isOwner = user?.id === game.owner_id
  const { id, moves, evals, human_side: humanSide } = game
  const engineSide = other(humanSide)
  const playing = game.status === 'playing'

  const [orientation, setOrientation] = useState<Side>(humanSide)
  const [details, setDetails] = useState(false)
  const [tab, setTab] = useState<Tab>('moves')
  const [promotion, setPromotion] = useState<{ from: Key; to: Key } | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The board's key: a refused or cancelled move's piece has to go back.
  const [boardReset, setBoardReset] = useState(0)

  const { boardRef, activePly, jumpTo } = usePlyNav(moves.length, playing)
  const positions = usePositions(moves)
  const shown = positionAt(positions, activePly)
  const atLatest = activePly === moves.length
  const canMove =
    isOwner &&
    playing &&
    atLatest &&
    humanSide === (moves.length % 2 === 0 ? 'white' : 'black')

  const act = useCallback(async (action: () => Promise<unknown>) => {
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(errorMessage(e))
      setBoardReset((n) => n + 1)
    }
  }, [setError, setBoardReset])

  const move = useCallback(
    (from: Key, to: Key, promote = '') =>
      void act(() => playMove(id, `${from}${to}${promote}`, moves.length)),
    [act, id, moves.length],
  )

  // Chessground redraws whenever this identity changes.
  const cgConfig = useMemo((): Config => {
    const chess = new Chess(shown.fen)
    return {
      coordinates: true,
      orientation,
      fen: shown.fen,
      turnColor: chess.turn() === 'w' ? 'white' : 'black',
      check: chess.isCheck(),
      lastMove: shown.from && shown.to ? [shown.from, shown.to] : undefined,
      premovable: { enabled: false },
      movable: {
        free: false,
        color: canMove ? humanSide : undefined,
        dests: canMove ? legalDests(chess) : new Map<Key, Key[]>(),
        events: {
          after: (from, to) => {
            const promotes = chess
              .moves({ verbose: true })
              .some((m) => m.from === from && m.to === to && m.promotion)
            if (promotes) setPromotion({ from, to })
            else move(from, to)
          },
        },
      },
    }
  }, [orientation, shown, canMove, humanSide, move, setPromotion])

  // The running search, else the engine's last one before this ply.
  const live =
    liveSearch !== null && atLatest && liveSearch.ply === moves.length
      ? liveSearch
      : null
  const stored = evalsAt(evals, activePly)[engineSide]
  const searchPly = live ? moves.length : (stored?.ply ?? 0)
  const info = live?.info ?? stored?.info ?? null
  const searchFen = info
    ? positionAt(positions, searchPly).fen
    : null
  const value = toWhite(info, engineSide)

  const { byWhite, byBlack } = captured(shown.fen)
  const bar = (color: Side) => (
    <PlayerBar
      color={color}
      name={color === humanSide ? game.owner_login : game.engine_name}
      version={null}
      change={null}
      current={null}
      pieces={color === 'white' ? byWhite : byBlack}
      clock={null}
      since={0}
      active={false}
    />
  )

  return (
    <Page>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-meta text-muted">
        <StatusDot online={game.online} />
        <span>
          <span className="text-fg">{game.engine_name}</span> on{' '}
          {isOwner ? 'your' : `${game.owner_login}'s`} machine
        </span>
        <span className="text-faint">·</span>
        <span>unrated</span>
        <span className="ml-auto flex items-center gap-2">
          Engine details
          <Switch
            label="Engine details"
            checked={details}
            onChange={setDetails}
          />
        </span>
      </div>

      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
        <div
          className="flex flex-col gap-2.5"
          style={boardStyle(details)}
        >
          {bar(other(orientation))}
          <div className="flex gap-3">
            {details && (
              <EvalBar
                side={engineSide}
                title={`${game.engine_name}: ${formatEval(value)}`}
                value={value}
                flipped={orientation === 'black'}
              />
            )}
            <div ref={boardRef} className="relative">
              {/* Keyed on `details` too: it moves the board, whose bounds
                  chessground caches until a resize. */}
              <Chessground key={`${boardReset}-${details}`} config={cgConfig} />
              {promotion && (
                <PromotionPicker
                  side={humanSide}
                  onPick={(letter) => {
                    setPromotion(null)
                    move(promotion.from, promotion.to, letter)
                  }}
                  onCancel={() => {
                    setPromotion(null)
                    setBoardReset((n) => n + 1)
                  }}
                />
              )}
              <FlipButton onFlip={() => setOrientation(other)} />
            </div>
          </div>
          {bar(orientation)}
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:pt-10">
          <Status game={game} connected={connected} isOwner={isOwner} />
          {isOwner && <Controls game={game} act={act} />}
          {error && <ErrorText>{error}</ErrorText>}
          <div className={`${panel} flex flex-col overflow-hidden`}>
            {details && (
              <>
                <EngineSearch
                  side={engineSide}
                  name={game.engine_name}
                  thinking={live !== null}
                  info={info}
                  fen={searchFen}
                  startPly={searchPly}
                />
                <Tabs tabs={TABS} value={tab} onChange={setTab} />
              </>
            )}
            <div className="flex h-60 flex-col">
              {(!details || tab === 'moves') && (
                <MoveList
                  moves={moves}
                  bookPlies={0}
                  activePly={activePly}
                  onJump={jumpTo}
                />
              )}
              {details && tab === 'graph' && (
                <EvalGraph evals={evals} activePly={activePly} onJump={jumpTo} />
              )}
              {details && tab === 'log' && (
                <GameDebug lines={uciLines} live={playing} />
              )}
            </div>
            <MoveNav activePly={activePly} plies={moves.length} onJump={jumpTo} />
          </div>
        </div>
      </div>
    </Page>
  )
}

function PlayLoader({ id }: { id: string }) {
  const { loadError, game, ...live } = useHumanGame(id)
  if (loadError) {
    return isNotFound(loadError) ? (
      <NotFound />
    ) : (
      <LoadError what="this game" error={loadError} />
    )
  }
  return game ? <PlayView game={game} {...live} /> : <Loading />
}

/** Keyed on the id, so a new game starts from a clean slate. */
export const meta: Route.MetaFunction = () => pageMeta({ title: siteTitle('Play your engine'), noindex: true })

export default function PlayPage() {
  const { id = '' } = useParams()
  return <PlayLoader key={id} id={id} />
}
