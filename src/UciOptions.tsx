import { useState } from 'react'
import type { EngineOptionOutput } from './api'
import { Select, Switch } from './controls'
import { button, field, iconButton } from './styles'
import {
  choose,
  defaultValue,
  editableOptions,
  hasSlider,
  optionError,
  type ChosenOptions,
} from './engineOptions'

/** Opens a side's options panel; says how many are changed. */
export function OptionsToggle({
  declared,
  chosen,
  open,
  onToggle,
  className = '',
}: {
  declared: EngineOptionOutput[]
  chosen: ChosenOptions
  open: boolean
  onToggle: () => void
  className?: string
}) {
  const none = editableOptions(declared).length === 0
  const changed = Object.keys(chosen).length
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onToggle}
      disabled={none}
      title={none ? 'This version declares no UCI options' : 'UCI options'}
      className={`${button.secondary} h-[34px] px-2.5 ${open ? 'bg-surface-2' : ''} ${className}`}
    >
      Options
      {changed > 0 && <span className="num text-muted">{changed}</span>}
    </button>
  )
}

export function OptionsPanel({
  declared,
  chosen,
  onChange,
}: {
  declared: EngineOptionOutput[]
  chosen: ChosenOptions
  onChange: (chosen: ChosenOptions) => void
}) {
  const [filter, setFilter] = useState('')
  const editable = editableOptions(declared)
  const shown = editable.filter((o) => o.name.toLowerCase().includes(filter.trim().toLowerCase()))
  const changed = Object.keys(chosen).length

  return (
    <div className="flex flex-col rounded-lg border border-line bg-surface">
      <div className="flex items-center gap-3 border-b border-line px-3 py-2">
        {editable.length > 8 ? (
          <input
            type="search"
            aria-label="Filter options"
            placeholder={`Filter ${editable.length} options`}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className={`${field} h-7 min-w-0 flex-1 text-meta`}
          />
        ) : (
          <span className="flex-1 text-meta text-muted">
            {editable.length} {editable.length === 1 ? 'option' : 'options'}
          </span>
        )}
        {changed > 0 && (
          <button type="button" className={button.small} onClick={() => onChange({})}>
            Reset all
          </button>
        )}
      </div>
      <div className="max-h-[300px] overflow-y-auto px-3">
        {shown.map((o) => (
          <OptionRow
            key={o.name}
            option={o}
            value={chosen[o.name] ?? defaultValue(o)}
            changed={o.name in chosen}
            onChange={(value) => onChange(choose(chosen, o, value))}
          />
        ))}
        {shown.length === 0 && (
          <p className="py-3 text-meta text-faint">No option matches “{filter}”</p>
        )}
      </div>
      <p className="border-t border-line px-3 py-2 text-xs text-faint">
        A game runs on one CPU core, which both engines share, and each engine stays within
        its memory limit: set Threads and Hash to fit. An option the engine rejects aborts
        the game.
      </p>
    </div>
  )
}

function OptionRow({
  option: o,
  value,
  changed,
  onChange,
}: {
  option: EngineOptionOutput
  value: string
  changed: boolean
  onChange: (value: string) => void
}) {
  const error = optionError(o, value)
  const range = o.type === 'spin' && o.min != null && o.max != null ? `${o.min}–${o.max}` : null
  return (
    <div className="flex items-center gap-3 border-b border-line-row py-2 last:border-b-0">
      <div className="flex min-w-0 flex-1 flex-col">
        <span className={`truncate text-sm ${changed ? 'font-medium text-fg' : 'text-muted'}`}>
          {o.name}
        </span>
        <span className="truncate text-xs text-faint">
          {error ? (
            <span className="text-loss">{error}</span>
          ) : (
            <>
              default <span className="num">{defaultValue(o) || '—'}</span>
              {range && (
                <>
                  {' · '}
                  <span className="num">{range}</span>
                </>
              )}
            </>
          )}
        </span>
      </div>
      <OptionControl option={o} value={value} invalid={error !== null} onChange={onChange} />
      <button
        type="button"
        aria-label={`Reset ${o.name}`}
        title="Reset to default"
        onClick={() => onChange(defaultValue(o))}
        className={`${iconButton} ${changed ? '' : 'invisible'}`}
      >
        ↺
      </button>
    </div>
  )
}

function OptionControl({
  option: o,
  value,
  invalid,
  onChange,
}: {
  option: EngineOptionOutput
  value: string
  invalid: boolean
  onChange: (value: string) => void
}) {
  const border = invalid ? 'border-loss focus:border-loss' : ''
  switch (o.type) {
    case 'check':
      return <Switch label={o.name} checked={value === 'true'} onChange={(on) => onChange(String(on))} />
    case 'combo':
      return (
        <Select aria-label={o.name} className="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
          {o.vars.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </Select>
      )
    case 'spin':
      return (
        <span className="flex items-center gap-2">
          {hasSlider(o) && (
            <input
              type="range"
              aria-label={`${o.name} slider`}
              min={o.min ?? undefined}
              max={o.max ?? undefined}
              value={invalid ? Number(defaultValue(o)) : Number(value)}
              onChange={(e) => onChange(e.target.value)}
              className="w-28 accent-fg"
            />
          )}
          <input
            type="text"
            inputMode="numeric"
            aria-label={o.name}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className={`${field} num w-24 text-right ${border}`}
          />
        </span>
      )
    default:
      return (
        <input
          type="text"
          aria-label={o.name}
          value={value}
          placeholder="empty"
          onChange={(e) => onChange(e.target.value)}
          className={`${field} w-44 ${border}`}
        />
      )
  }
}
