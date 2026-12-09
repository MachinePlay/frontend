import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useAction } from './useAction'
import {
  gameUrl,
  defaultMemory,
  memoryShortfall,
  startGame,
  takesGames,
  type EngineOut,
  type EngineVersionOut,
} from './api'
import { button } from './styles'
import { MemorySelect, RunnerSelect, TcSelect } from './GameSetup'
import { usePlayableEngines, useRunnerPick } from './useGameSetup'
import { DEFAULT_TC } from './tc'
import { Select } from './controls'
import { ErrorText, Hint, Modal } from './ui'
import { useEngineVersions } from './useEngineVersions'

function SideRow({
  label,
  engines,
  engineId,
  onEngine,
  versions,
  versionId,
  onVersion,
  memoryMb,
  onMemory,
}: {
  label: string
  engines: EngineOut[]
  engineId: string
  onEngine: (id: string) => void
  versions: EngineVersionOut[]
  versionId: string
  onVersion: (id: string) => void
  memoryMb: number
  onMemory: (mb: number) => void
}) {
  return (
    <div className="grid grid-cols-[64px_minmax(0,1fr)_112px_88px] items-center gap-2">
      <span className="text-sm text-muted">{label}</span>
      <Select
        aria-label={`${label} engine`}
        value={engineId}
        onChange={(e) => onEngine(e.target.value)}
      >
        {engines.map((e) => (
          <option key={e.id} value={e.id}>
            {e.owner_login}/{e.name}
          </option>
        ))}
      </Select>
      <Select
        aria-label={`${label} version`}
        value={versionId}
        onChange={(e) => onVersion(e.target.value)}
        disabled={versions.length === 0}
      >
        {versions.length === 0 ? (
          <option value="">Version</option>
        ) : (
          versions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.version}
            </option>
          ))
        )}
      </Select>
      <MemorySelect label={`${label} memory`} value={memoryMb} onChange={onMemory} />
    </div>
  )
}

function NewGameForm({ whiteEngineId }: { whiteEngineId?: string }) {
  const navigate = useNavigate()
  const engines = usePlayableEngines()
  const { runners, runnerId, runner, pick } = useRunnerPick()
  // '' means "use the default".
  const [whiteSel, setWhiteSel] = useState(whiteEngineId ?? '')
  const [blackSel, setBlackSel] = useState('')
  const [whiteVerSel, setWhiteVerSel] = useState('')
  const [blackVerSel, setBlackVerSel] = useState('')
  const [tc, setTc] = useState(DEFAULT_TC)
  // null means "what fits the runner".
  const [whiteMemSel, setWhiteMemory] = useState<number | null>(null)
  const [blackMemSel, setBlackMemory] = useState<number | null>(null)
  const { busy: starting, error, run } = useAction()

  const whiteId = whiteSel || engines[0]?.id || ''
  const blackId =
    blackSel || engines.find((e) => e.id !== whiteId)?.id || engines[0]?.id || ''

  const whiteVersions = useEngineVersions(engines.find((e) => e.id === whiteId))
  const blackVersions = useEngineVersions(engines.find((e) => e.id === blackId))
  const whiteVersionId = whiteVerSel || whiteVersions[0]?.id || ''
  const blackVersionId = blackVerSel || blackVersions[0]?.id || ''
  const whiteMemory = whiteMemSel ?? defaultMemory(runner)
  const blackMemory = blackMemSel ?? defaultMemory(runner)
  const shortfall = memoryShortfall(runner, whiteMemory + blackMemory)

  const start = async () => {
    if (!whiteId || !blackId || !runner || !takesGames(runner) || shortfall) return
    await run(async () => {
      const id = await startGame({
        whiteEngineId: whiteId,
        blackEngineId: blackId,
        runnerId,
        whiteVersionId: whiteVersionId || undefined,
        blackVersionId: blackVersionId || undefined,
        tc,
        whiteMemoryMb: whiteMemory,
        blackMemoryMb: blackMemory,
      })
      await navigate(gameUrl(id))
    })
  }

  if (engines.length === 0) {
    return <Hint>No engines with an uploaded version yet.</Hint>
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        void start()
      }}
    >
      <SideRow
        label="White"
        engines={engines}
        engineId={whiteId}
        onEngine={(id) => {
          setWhiteSel(id)
          setWhiteVerSel('')
        }}
        versions={whiteVersions}
        versionId={whiteVersionId}
        onVersion={setWhiteVerSel}
        memoryMb={whiteMemory}
        onMemory={setWhiteMemory}
      />
      <SideRow
        label="Black"
        engines={engines}
        engineId={blackId}
        onEngine={(id) => {
          setBlackSel(id)
          setBlackVerSel('')
        }}
        versions={blackVersions}
        versionId={blackVersionId}
        onVersion={setBlackVerSel}
        memoryMb={blackMemory}
        onMemory={setBlackMemory}
      />
      <div className="grid grid-cols-[64px_minmax(0,1fr)_208px] items-center gap-2">
        <span className="text-sm text-muted">Runner</span>
        <RunnerSelect runners={runners} runner={runner} onChange={pick} />
        <TcSelect value={tc} onChange={setTc} />
      </div>
      {runner && !takesGames(runner) && (
        <ErrorText>
          Runner {runner.name} is {runner.online ? 'shutting down' : 'offline'}
        </ErrorText>
      )}
      {shortfall && <ErrorText>{shortfall}</ErrorText>}
      {error && <ErrorText>{error}</ErrorText>}
      <div className="mt-2 flex items-center gap-3">
        <button
          type="submit"
          disabled={starting || !runner || !takesGames(runner) || shortfall !== null}
          className={button.primary}
        >
          {starting ? 'Starting…' : 'Start game'}
        </button>
        <span className="text-xs text-faint">
          The game opens as soon as the runner picks it up.
        </span>
      </div>
    </form>
  )
}

export function NewGameDialog({
  open,
  onClose,
  whiteEngineId,
}: {
  open: boolean
  onClose: () => void
  whiteEngineId?: string
}) {
  return (
    <Modal open={open} onClose={onClose} title="Start a game">
      <NewGameForm whiteEngineId={whiteEngineId} />
    </Modal>
  )
}
