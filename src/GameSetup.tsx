import { runnerOptionLabel, takesGames, type RunnerOut } from './api'
import { TC_PRESETS } from './tc'
import { Select } from './controls'
import { StatusDot } from './ui'

export function RunnerSelect({
  runners,
  runner,
  onChange,
  className,
}: {
  runners: RunnerOut[]
  runner: RunnerOut | undefined
  onChange: (runnerId: string) => void
  className?: string
}) {
  return (
    <Select
      aria-label="Runner"
      className={className}
      value={runner?.runner_id ?? ''}
      onChange={(e) => onChange(e.target.value)}
      disabled={runners.length === 0}
      leading={runner && <StatusDot online={runner.online} size={7} />}
    >
      {runners.length === 0 ? (
        <option value="">No runners registered</option>
      ) : (
        runners.map((r) => (
          <option key={r.runner_id} value={r.runner_id} disabled={!takesGames(r)}>
            {runnerOptionLabel(r)}
          </option>
        ))
      )}
    </Select>
  )
}

export function TcSelect({
  value,
  onChange,
  className,
}: {
  value: string
  onChange: (tc: string) => void
  className?: string
}) {
  return (
    <Select
      aria-label="Time control"
      title="Time control (base + increment)"
      className={className}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {TC_PRESETS.map((p) => (
        <option key={p.value} value={p.value}>
          {p.label}
        </option>
      ))}
    </Select>
  )
}
