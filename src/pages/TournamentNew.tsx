import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAction } from '../useAction'
import { queries } from '../queries'
import { useAuth } from '../auth-context'
import { MemorySelect, RunnerSelect, TcSelect } from '../GameSetup'
import { usePlayableEngines, useRunnerPick } from '../useGameSetup'
import {
  createTournament,
  defaultMemory,
  memoryShortfall,
  takesGames,
  tournamentUrl,
  type EngineOptionOutput,
  type EngineOut,
  type TournamentFormat,
} from '../api'
import { useEngineVersions } from '../useEngineVersions'
import { OptionsPanel, OptionsToggle } from '../UciOptions'
import { optionErrors, toRequest, type ChosenOptions } from '../engineOptions'
import {
  DEFAULT_TC,
  estimateTournamentSeconds,
  ratingCategory,
} from '../tc'
import { formatCount, formatDuration, plural } from '../format'
import { button, field, link, panel } from '../styles'
import { Segmented, Select, Switch } from '../controls'
import { ErrorText, Hint, Page, PageHeader } from '../ui'
import type { Route } from './+types/TournamentNew'
import { pageMeta, siteTitle } from '../meta'
import { MAX_GAMES_PER_TOURNAMENT, NO_BOOK } from '../mirrors'

// `key` keeps a row's identity (and the gauntlet head) across removals;
// `versionId` '' means latest; `memoryMb` null, what fits the runner;
// `declared`, the options of the version `options` were chosen for.
type Entry = {
  key: string
  engineId: string
  versionId: string
  memoryMb: number | null
  options: ChosenOptions
  declared: EngineOptionOutput[]
}

const mkEntry = (engineId: string): Entry => ({
  key: crypto.randomUUID(),
  engineId,
  versionId: '',
  memoryMb: null,
  options: {},
  declared: [],
})

/** The most engine memory any one game of the tournament needs. */
function largestPairingMemory(
  entries: Entry[],
  headKey: string | null,
  fallback: number,
): number {
  const memory = (e: Entry) => e.memoryMb ?? fallback
  const head = entries.find((e) => e.key === headKey)
  const rest = entries.filter((e) => e !== head).map(memory)
  if (head) return rest.length > 0 ? memory(head) + Math.max(...rest) : 0
  const [a = 0, b = 0] = rest.sort((x, y) => y - x)
  return a + b
}

function pairingCount(format: TournamentFormat, n: number): number {
  if (n < 2) return 0
  return format === 'gauntlet' ? n - 1 : (n * (n - 1)) / 2
}


function EntryRow({
  entry,
  engines,
  gauntlet,
  isHead,
  onEngine,
  onVersion,
  memoryMb,
  onMemory,
  onOptions,
  onMakeHead,
  onRemove,
}: {
  entry: Entry
  memoryMb: number
  engines: EngineOut[]
  gauntlet: boolean
  isHead: boolean
  onEngine: (engineId: string) => void
  onVersion: (versionId: string) => void
  onMemory: (mb: number) => void
  onOptions: (options: ChosenOptions, declared: EngineOptionOutput[]) => void
  onMakeHead: () => void
  onRemove: () => void
}) {
  const engine = engines.find((e) => e.id === entry.engineId)
  const versions = useEngineVersions(engine)
  const [open, setOpen] = useState(false)
  const declared =
    (entry.versionId ? versions.find((v) => v.id === entry.versionId) : versions[0])
      ?.options ?? []
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Select
          aria-label="Engine"
          className="flex-1"
          value={entry.engineId}
          onChange={(e) => onEngine(e.target.value)}
        >
          {engines.map((e) => (
            <option key={e.id} value={e.id}>
              {e.owner_login}/{e.name}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Version"
          title="Version to enter"
          className="w-[120px] shrink-0"
          value={entry.versionId}
          onChange={(e) => onVersion(e.target.value)}
        >
          <option value="">latest</option>
          {versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.version}
            </option>
          ))}
        </Select>
        <MemorySelect
          label="Memory"
          className="w-[88px] shrink-0"
          value={memoryMb}
          onChange={onMemory}
        />
        <OptionsToggle
          declared={declared}
          chosen={entry.options}
          open={open && declared.length > 0}
          onToggle={() => setOpen(!open)}
          className="w-[92px] shrink-0"
        />
        {gauntlet &&
          (isHead ? (
            <span className="w-20 shrink-0 text-center text-xs text-fg">Head</span>
          ) : (
            <button
              type="button"
              onClick={onMakeHead}
              className={`${link} w-20 shrink-0 text-center text-xs`}
            >
              Make head
            </button>
          ))}
        <button
          type="button"
          onClick={onRemove}
          aria-label="Remove participant"
          title="Remove"
          className="w-5 shrink-0 text-center text-faint transition-colors hover:text-loss"
        >
          ✕
        </button>
      </div>
      {open && declared.length > 0 && (
        <OptionsPanel
          declared={declared}
          chosen={entry.options}
          onChange={(options) => onOptions(options, declared)}
        />
      )}
    </div>
  )
}

function SetupRow({
  label,
  hint,
  children,
}: {
  label: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4">
      <span className="text-sm text-muted sm:pt-[7px]">{label}</span>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-h-[34px] items-center gap-2">{children}</div>
        {hint && <span className="text-xs text-faint">{hint}</span>}
      </div>
    </div>
  )
}

export const meta: Route.MetaFunction = () => pageMeta({ title: siteTitle('New tournament'), noindex: true })

export default function TournamentNew() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user, login } = useAuth()

  const engines = usePlayableEngines()
  const { runners, runnerId, runner: selectedRunner, pick: pickRunner } = useRunnerPick()
  const { data: books = [] } = useQuery(queries.books())

  const [name, setName] = useState('')
  const [format, setFormat] = useState<TournamentFormat>('round_robin')
  const [entries, setEntries] = useState<Entry[]>([])
  const [seeded, setSeeded] = useState(false)
  const [headKey, setHeadKey] = useState('')
  const [gamesPerPairing, setGamesPerPairing] = useState(2)
  const [tcSel, setTcSel] = useState(DEFAULT_TC)
  const [rated, setRated] = useState(true)
  // '' until the catalog loads, then the first book.
  const [bookSel, setBookSel] = useState('')
  const { busy: submitting, error, run } = useAction()

  // Seeded during render, not in an effect, to avoid an extra commit.
  const [first, second] = engines
  if (!seeded && first) {
    setSeeded(true)
    setEntries([mkEntry(first.id), mkEntry((second ?? first).id)])
  }

  const book = bookSel || books[0]?.slug || NO_BOOK
  const selectedBook = books.find((b) => b.slug === book)


  const effectiveHeadKey =
    format === 'gauntlet'
      ? entries.some((e) => e.key === headKey)
        ? headKey
        : (entries[0]?.key ?? '')
      : ''

  // An explicit version equal to "latest" is only caught server-side.
  const dup =
    new Set(entries.map((e) => `${e.engineId}|${e.versionId}`)).size !==
    entries.length

  const shortfall =
    entries.length >= 2
      ? memoryShortfall(
          selectedRunner,
          largestPairingMemory(
            entries,
            format === 'gauntlet' ? effectiveHeadKey : null,
            defaultMemory(selectedRunner),
          ),
        )
      : null

  const pairings = pairingCount(format, entries.length)
  const games = pairings * gamesPerPairing
  const maxPerPairing = pairings > 0 ? Math.floor(MAX_GAMES_PER_TOURNAMENT / pairings) : MAX_GAMES_PER_TOURNAMENT
  const tooManyGames = games > MAX_GAMES_PER_TOURNAMENT
  const eta = estimateTournamentSeconds(
    games,
    tcSel,
    selectedRunner?.max_games ?? 0,
  )

  const updateEntry = (key: string, patch: Partial<Entry>) =>
    setEntries((prev) =>
      prev.map((e) => (e.key === key ? { ...e, ...patch } : e)),
    )

  const valid =
    name.trim() !== '' &&
    entries.length >= 2 &&
    !dup &&
    gamesPerPairing >= 1 &&
    !tooManyGames &&
    shortfall === null &&
    !entries.some((e) => optionErrors(e.declared, e.options)) &&
    selectedRunner !== undefined &&
    takesGames(selectedRunner) &&
    (format !== 'gauntlet' || effectiveHeadKey !== '')

  const submit = async () => {
    if (!valid) return
    await run(async () => {
      const detail = await createTournament({
        name: name.trim(),
        format,
        entries: entries.map((e) => ({
          engine_id: e.engineId,
          version_id: e.versionId || null,
          memory_mb: e.memoryMb ?? defaultMemory(selectedRunner),
          options: toRequest(e.declared, e.options),
        })),
        gauntlet_head_index:
          format === 'gauntlet'
            ? entries.findIndex((e) => e.key === effectiveHeadKey)
            : null,
        games_per_pairing: gamesPerPairing,
        runner_id: runnerId,
        tc: tcSel,
        rated,
        book,
      })
      await queryClient.invalidateQueries(queries.tournaments())
      await navigate(tournamentUrl(detail.id))
    })
  }

  return (
    <Page className="!max-w-[720px] !gap-6">
      <PageHeader
        title="New tournament"
        subtitle="Pick engines, a time control and a runner. Games start right away."
      />

      <div className={`${panel} flex flex-col gap-[18px] p-6`}>
        <span className="text-meta text-faint">Setup</span>
        <SetupRow label="Name">
          <input
            className={`${field} min-w-0 flex-1`}
            value={name}
            placeholder="My tournament"
            onChange={(e) => setName(e.target.value)}
          />
        </SetupRow>
        <SetupRow
          label="Format"
          hint={
            format === 'gauntlet'
              ? 'Gauntlet plays one head engine against the rest.'
              : 'Everyone plays everyone.'
          }
        >
          <Segmented
            label="Format"
            value={format}
            onChange={setFormat}
            options={[
              { value: 'round_robin', label: 'Round robin' },
              { value: 'gauntlet', label: 'Gauntlet' },
            ]}
          />
        </SetupRow>
        <SetupRow
          label="Games per pairing"
          hint={`Colours alternate · up to ${formatCount(maxPerPairing)} for ${pairings} ${plural(pairings, 'pairing')}`}
        >
          <input
            type="number"
            min={1}
            max={maxPerPairing}
            className={`${field} w-20`}
            value={gamesPerPairing}
            onChange={(e) =>
              setGamesPerPairing(Math.max(1, Number(e.target.value) || 1))
            }
          />
        </SetupRow>
        <SetupRow label="Runner">
          <RunnerSelect
            className="flex-1"
            runners={runners}
            runner={selectedRunner}
            onChange={pickRunner}
          />
          <TcSelect className="w-[120px] shrink-0" value={tcSel} onChange={setTcSel} />
        </SetupRow>
        <SetupRow label="Rated">
          <Switch checked={rated} onChange={setRated} label="Rated" />
          <span className="text-meta text-muted">
            {rated
              ? `Finished games count toward ${ratingCategory(tcSel)} ratings`
              : 'No game changes any rating'}
          </span>
        </SetupRow>
        <SetupRow
          label="Openings"
          hint={
            selectedBook
              ? `${formatCount(selectedBook.lines)} lines, ${selectedBook.plies} plies deep. ` +
                'Each is played twice, once from each side.'
              : 'Without a book, two engines that always pick the same move ' +
                'replay one game per colour — the tournament tells you nothing.'
          }
        >
          <Select
            aria-label="Opening book"
            title="Opening book each pairing is dealt from"
            className="flex-1"
            value={book}
            onChange={(e) => setBookSel(e.target.value)}
          >
            {books.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.name}
              </option>
            ))}
            <option value={NO_BOOK}>None — always from the start</option>
          </Select>
        </SetupRow>
      </div>

      <div className={`${panel} flex flex-col gap-3 p-6`}>
        <span className="text-meta text-faint">Participants · {entries.length}</span>
        {!first ? (
          <Hint>No engines to enter — upload one first</Hint>
        ) : (
          <>
            <div className="flex max-h-[26rem] flex-col gap-2 overflow-y-auto">
              {entries.map((entry) => (
                <EntryRow
                  key={entry.key}
                  entry={entry}
                  engines={engines}
                  gauntlet={format === 'gauntlet'}
                  isHead={effectiveHeadKey === entry.key}
                  onEngine={(engineId) =>
                    updateEntry(entry.key, { engineId, versionId: '', options: {} })
                  }
                  onVersion={(versionId) =>
                    updateEntry(entry.key, { versionId, options: {} })
                  }
                  onOptions={(options, declared) =>
                    updateEntry(entry.key, { options, declared })
                  }
                  memoryMb={entry.memoryMb ?? defaultMemory(selectedRunner)}
                  onMemory={(memoryMb) => updateEntry(entry.key, { memoryMb })}
                  onMakeHead={() => setHeadKey(entry.key)}
                  onRemove={() =>
                    setEntries((prev) => prev.filter((e) => e.key !== entry.key))
                  }
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setEntries((prev) => [...prev, mkEntry(first.id)])}
              className={`${link} self-start text-sm`}
            >
              + Add participant
            </button>
            {dup && (
              <ErrorText>The same engine and version is entered more than once</ErrorText>
            )}
            {shortfall && <ErrorText>{shortfall}</ErrorText>}
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4">
        {user ? (
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!valid || submitting}
            className={button.primary}
          >
            {submitting ? 'Starting…' : 'Create & start'}
          </button>
        ) : (
          <button type="button" onClick={login} className={button.primary}>
            Sign in to create
          </button>
        )}
        {entries.length >= 2 && !dup && (
          <span className="text-meta text-muted">
            {formatCount(games)} {plural(games, 'game')} on{' '}
            {selectedRunner?.name ?? '—'}
            {selectedRunner && (
              <span className="text-faint"> ({selectedRunner.max_games} at a time)</span>
            )}
            {eta !== null && <> · ~{formatDuration(eta)}</>}
          </span>
        )}
      </div>
      {tooManyGames && (
        <ErrorText>
          {formatCount(games)} games is over the {formatCount(MAX_GAMES_PER_TOURNAMENT)} limit — at
          most {maxPerPairing} per pairing with {pairings}{' '}
          {plural(pairings, 'pairing')}
        </ErrorText>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </Page>
  )
}
