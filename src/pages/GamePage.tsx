import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { Config } from '@lichess-org/chessground/config'
import { FlipButton, MoveList, MoveNav, PlayerBar } from '../BoardParts'
import { captured } from '../captured'
import { Chessground } from '../Chessground'
import {
  cancelGame,
  fetchGame,
  gameImageUrl,
  gameUrl,
  isNotFound,
  runnerUrl,
  tournamentUrl,
  type GameDetailOut,
  type SearchInfo,
  type Side,
} from '../api'
import { useAuth } from '../auth-context'
import { EvalBar } from '../EvalBar'
import { evalsAt, formatEval, toWhite } from '../eval'
import { capitalize, formatMemory, formatResult, utcDate } from '../format'
import { moveNumber } from '../games'
import { GameDebug } from '../GameDebug'
import { EngineSearch, EvalGraph } from '../GameLines'
import { MoreFromTournament } from '../MoreFromTournament'
import { panel } from '../styles'
import { formatTc } from '../tc'
import { formatOptions } from '../engineOptions'
import { ConfirmButton, Tabs } from '../controls'
import { LiveDot, LoadError, Page } from '../ui'
import { useGame } from '../useGame'
import { useRunnerStream } from '../useRunnerStream'
import { usePlyNav } from '../usePlyNav'
import { positionAt, usePositions } from '../usePositions'
import NotFound from './NotFound'
import type { Route } from './+types/GamePage'
import { pageMeta, siteTitle } from '../meta'
import { CACHE, cached, loaderHeaders, orNotFound, skipServer } from '../loaders'

const TABS = [
  { value: 'moves', label: 'Moves' },
  { value: 'graph', label: 'Eval graph' },
  { value: 'log', label: 'UCI log' },
] as const
type Tab = (typeof TABS)[number]['value']

const Dot = () => <span className="text-faint">·</span>

function GameView({
  id,
  initial,
}: {
  id: string
  initial?: { game: GameDetailOut; fetchedAt: number }
}) {
  const { user } = useAuth()
  const {
    loadError,
    detail,
    connStatus,
    whiteName,
    blackName,
    whiteVersion,
    blackVersion,
    whiteRating,
    blackRating,
    tc,
    runnerId,
    bookPlies,
    moves,
    evals,
    liveSearch,
    uciLines,
    result,
    reason,
    status: gameStatus,
    clocks,
    endedAt,
    refresh,
  } = useGame(id, initial)
  const [orientation, setOrientation] = useState<Side>('white')
  const [tab, setTab] = useState<Tab>('moves')

  const { boardRef, viewPly, activePly: effectiveViewPly, jumpTo } = usePlyNav(
    moves.length,
    gameStatus === 'playing',
  )
  const following = viewPly === null && gameStatus === 'playing'
  // The game plays on while its runner is away; it resumes with a snapshot.
  const runners = useRunnerStream(gameStatus === 'playing')
  const runnerAway =
    gameStatus === 'playing' &&
    runnerId !== null &&
    !(runners.get(runnerId)?.online ?? detail?.runner_online ?? true)
  const isClockTicking = following && !runnerAway

  const positions = usePositions(moves)
  const { fen: displayFen, from, to } = positionAt(positions, effectiveViewPly)

  // Chessground redraws whenever this identity changes.
  const cgConfig = useMemo(
    (): Config => ({
      viewOnly: true,
      coordinates: true,
      orientation,
      fen: displayFen,
      lastMove: from && to ? [from, to] : undefined,
    }),
    [orientation, displayFen, from, to],
  )

  if (loadError) {
    return isNotFound(loadError) ? (
      <NotFound />
    ) : (
      <LoadError what="this game" error={loadError} />
    )
  }

  // The running search if it's this side's turn live, else its last move's.
  const stored = evalsAt(evals, effectiveViewPly)
  const liveIsCurrent =
    liveSearch !== null && following && liveSearch.ply === moves.length
  const searchFor = (
    side: Side,
  ): { info: SearchInfo | null; fen: string | null; startPly: number } => {
    if (liveIsCurrent && liveSearch.side === side) {
      return { info: liveSearch.info, fen: displayFen, startPly: moves.length }
    }
    const found = stored[side]
    if (!found) return { info: null, fen: null, startPly: 0 }
    return {
      info: found.info,
      fen: positionAt(positions, found.ply).fen,
      startPly: found.ply,
    }
  }
  const whiteSearch = searchFor('white')
  const blackSearch = searchFor('black')
  const whiteEval = toWhite(whiteSearch.info, 'white')
  const blackEval = toWhite(blackSearch.info, 'black')

  const { byWhite, byBlack } = captured(displayFen)
  const sideToMove: Side =
    displayFen.split(' ')[1] === 'b' ? 'black' : 'white'
  const whiteBar = {
    color: 'white',
    name: whiteName,
    version: whiteVersion,
    change: whiteRating,
    current: detail?.white_current ?? null,
    pieces: byWhite,
    clock: clocks?.white ?? null,
    since: clocks?.updatedAt ?? 0,
    active: isClockTicking && sideToMove === 'white',
  } as const
  const blackBar = {
    color: 'black',
    name: blackName,
    version: blackVersion,
    change: blackRating,
    current: detail?.black_current ?? null,
    pieces: byBlack,
    clock: clocks?.black ?? null,
    since: clocks?.updatedAt ?? 0,
    active: isClockTicking && sideToMove === 'black',
  } as const
  const top = orientation === 'white' ? blackBar : whiteBar
  const bottom = orientation === 'white' ? whiteBar : blackBar

  const evalTitle = (side: Side, name: string | null, info: SearchInfo | null) =>
    `${capitalize(side)} engine${name ? ` (${name})` : ''}: ${formatEval(toWhite(info, side))}${
      info?.depth ? ` at depth ${info.depth}` : ''
    }`

  const tournamentId = detail?.tournament_id ?? null
  const canCancel =
    user != null &&
    (user.is_admin || user.id === detail?.creator_id || user.id === detail?.runner_owner_id)

  return (
    <Page>
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-meta text-muted">
        {gameStatus === 'playing' &&
          (runnerAway ? (
            <>
              <span>Runner reconnecting…</span>
              <Dot />
            </>
          ) : (
            <>
              <LiveDot />
              <span className="text-accent">
                {connStatus === 'error' ? 'Reconnecting…' : 'Live'}
              </span>
              <Dot />
            </>
          ))}
        {gameStatus === 'pending' && (
          <>
            <span>Waiting for a slot</span>
            <Dot />
          </>
        )}
        {gameStatus === 'ended' && (
          <>
            <span className="num font-medium text-fg">{formatResult(result)}</span>
            {reason && <span>{capitalize(reason)}</span>}
            <Dot />
          </>
        )}
        {gameStatus === 'aborted' && (
          <>
            <span className="text-loss">Aborted{reason ? ` · ${reason}` : ''}</span>
            {detail?.retried_as_id && <Dot />}
            {detail?.retried_as_id && (
              <Link
                to={gameUrl(detail.retried_as_id)}
                className="text-fg transition-colors hover:text-muted"
              >
                Replayed as a new game
              </Link>
            )}
            <Dot />
          </>
        )}
        {tournamentId && detail?.tournament_name ? (
          <>
            <Link
              to={tournamentUrl(tournamentId)}
              className="text-fg transition-colors hover:text-muted"
            >
              {detail.tournament_name}
            </Link>
            {detail.tournament_seq != null && (
              <span>Game {detail.tournament_seq + 1}</span>
            )}
          </>
        ) : (
          detail && <span>Casual</span>
        )}
        {tc && (
          <>
            <Dot />
            <span>{detail?.rated ? `rated ${detail.rating_category}` : 'unrated'}</span>
            <Dot />
            <span className="num">{formatTc(tc)}</span>
          </>
        )}
        {detail && (
          <>
            <Dot />
            <span className="num" title="Memory limit of each engine's container (white / black)">
              memory{' '}
              {detail.white_memory_mb === detail.black_memory_mb
                ? `${formatMemory(detail.white_memory_mb)} each`
                : `${formatMemory(detail.white_memory_mb)} / ${formatMemory(detail.black_memory_mb)}`}
            </span>
          </>
        )}
        {detail &&
          (['white', 'black'] as const).map((side) => {
            const options = side === 'white' ? detail.white_options : detail.black_options
            return (
              options.length > 0 && (
                <span key={side} className="contents">
                  <Dot />
                  <span title={`UCI options ${side} played with`}>
                    {side} {formatOptions(options)}
                  </span>
                </span>
              )
            )
          })}
        {runnerId && (
          <>
            <Dot />
            <Link to={runnerUrl(runnerId)} className="transition-colors hover:text-fg">
              runner {detail?.runner_name ?? ''}
            </Link>
          </>
        )}
      </div>

      <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:items-start">
        <div className="flex flex-col gap-2.5">
          <PlayerBar {...top} />
          <div className="flex gap-3">
            <div className="flex gap-1">
              <EvalBar
                side="white"
                title={evalTitle('white', whiteName, whiteSearch.info)}
                value={whiteEval}
                flipped={orientation === 'black'}
              />
              <EvalBar
                side="black"
                title={evalTitle('black', blackName, blackSearch.info)}
                value={blackEval}
                flipped={orientation === 'black'}
              />
            </div>
            <div ref={boardRef} className="relative">
              <Chessground config={cgConfig} />
              <FlipButton
                onFlip={() =>
                  setOrientation((o) => (o === 'white' ? 'black' : 'white'))
                }
              />
            </div>
          </div>
          <PlayerBar {...bottom} />
        </div>

        <div className="flex min-w-0 flex-col gap-4 lg:pt-10">
          <div className={`${panel} flex flex-col overflow-hidden`}>
            <EngineSearch
              side="white"
              name={whiteName}
              thinking={liveIsCurrent && liveSearch.side === 'white'}
              {...whiteSearch}
            />
            <EngineSearch
              side="black"
              name={blackName}
              thinking={liveIsCurrent && liveSearch.side === 'black'}
              {...blackSearch}
            />
            <Tabs tabs={TABS} value={tab} onChange={setTab} />
            <div className="flex h-60 flex-col">
              {tab === 'moves' && (
                <MoveList
                  moves={moves}
                  bookPlies={bookPlies}
                  activePly={effectiveViewPly}
                  onJump={jumpTo}
                />
              )}
              {tab === 'graph' && (
                <EvalGraph
                  evals={evals}
                  activePly={effectiveViewPly}
                  onJump={jumpTo}
                />
              )}
              {tab === 'log' && (
                <GameDebug lines={uciLines} live={gameStatus === 'playing'} />
              )}
            </div>
            <MoveNav
              activePly={effectiveViewPly}
              plies={moves.length}
              onJump={jumpTo}
            />
            {gameStatus === 'playing' && (
              <div className="px-2 pb-2">
                <button
                  type="button"
                  onClick={() => jumpTo(moves.length)}
                  disabled={following}
                  className={`flex h-[30px] w-full items-center justify-center gap-2 rounded border text-meta transition-colors ${
                    following
                      ? 'cursor-default border-accent/45 text-accent'
                      : 'border-line-strong text-muted hover:bg-surface-2 hover:text-fg'
                  }`}
                >
                  {following && <LiveDot />}
                  {following ? 'Following live' : 'Back to live'}
                </button>
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 text-meta text-muted">
            <span>
              Move {moveNumber(effectiveViewPly)}
              {effectiveViewPly < moves.length && ` / ${moveNumber(moves.length)}`}
              {gameStatus === 'playing' && following && ` · ${sideToMove} to move`}
            </span>
            {(gameStatus === 'playing' || gameStatus === 'pending') && canCancel && (
              <span className="ml-auto">
                <ConfirmButton
                  label="Cancel game"
                  confirmLabel="Really cancel?"
                  busyLabel="Cancelling…"
                  // A playing game's SSE stream delivers the aborted game_end.
                  onConfirm={async () => {
                    await cancelGame(id)
                    if (gameStatus === 'pending') await refresh()
                  }}
                />
              </span>
            )}
          </div>
        </div>
      </div>

      {tournamentId && (
        <MoreFromTournament
          tournamentId={tournamentId}
          gameId={id}
          plies={moves.length}
          endedAt={endedAt}
        />
      )}
    </Page>
  )
}

export async function loader({ params }: Route.LoaderArgs) {
  const game = await orNotFound(fetchGame(params.id))
  const over = game.status === 'ended' || game.status === 'aborted'
  return cached({ game }, over ? CACHE.finished : CACHE.liveGame)
}
export const clientLoader = skipServer
export const headers = loaderHeaders

function describe(g: GameDetailOut): string {
  const players = `${g.white_name} ${g.white_version_name} vs ${g.black_name} ${g.black_version_name}`
  const where = g.tournament_name
    ? ` in ${g.tournament_name}${g.tournament_seq != null ? `, game ${g.tournament_seq + 1}` : ''}`
    : ''
  const kind = `${g.rated ? `Rated ${g.rating_category}` : 'Unrated'}, ${formatTc(g.tc)}`
  const moves = `${moveNumber(g.moves.length)} moves`
  if (g.status === 'ended') {
    return `${players}: ${formatResult(g.result)}${g.reason ? ` (${g.reason})` : ''} in ${moves}. ${kind}, played ${utcDate(g.ended_at ?? g.created_at)}${where}.`
  }
  if (g.status === 'aborted') {
    return `${players}, aborted${g.reason ? ` (${g.reason})` : ''}. ${kind}${where}.`
  }
  return `${players}, ${g.status === 'playing' ? 'live' : 'waiting to start'}. ${kind}${where}.`
}

export const meta: Route.MetaFunction = ({ params, loaderData }) => {
  const g = loaderData?.game
  const state = !g
    ? ''
    : g.status === 'ended'
      ? formatResult(g.result)
      : g.status === 'playing'
        ? 'live'
        : g.status
  return pageMeta({
    title: siteTitle(
      g ? `${g.white_name} vs ${g.black_name} · ${state} · ${formatTc(g.tc)}` : 'Game',
    ),
    description: g ? describe(g) : undefined,
    path: `/game/${params.id}`,
    noindex: g?.status === 'aborted',
    image: g && gameImageUrl(g.id, g.moves.length),
  })
}

/** Keyed on the id, so moving to another game starts from a clean slate. */
export default function GamePage({ params, loaderData }: Route.ComponentProps) {
  return <GameView key={params.id} id={params.id} initial={loaderData ?? undefined} />
}
