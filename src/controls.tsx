import { useEffect, useState, type ComponentProps, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { CheckIcon, CloseIcon, PencilIcon } from './icons'
import { button, field, iconButton } from './styles'
import { ErrorText } from './ui'
import { useAction } from './useAction'

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: ReactNode }[]
  value: T
  onChange: (value: T) => void
  label: string
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex shrink-0 gap-0.5 rounded border border-line p-0.5 text-meta"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`whitespace-nowrap rounded-[3px] px-3 py-1 transition-colors ${
            o.value === value ? 'bg-line text-fg' : 'text-muted hover:text-fg'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-[34px] shrink-0 rounded-full transition-colors ${
        checked ? 'bg-fg' : 'bg-line-strong'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-bg transition-[left] ${
          checked ? 'left-4' : 'left-0.5'
        }`}
      />
    </button>
  )
}

export function Checkbox({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex cursor-pointer select-none items-center gap-2">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border text-xs font-semibold peer-focus-visible:outline peer-focus-visible:outline-muted ${
          checked ? 'border-fg bg-fg text-bg' : 'border-line-strong'
        }`}
      >
        {checked && '✓'}
      </span>
      {children}
    </label>
  )
}

/** A native select drawn like the text inputs. */
export function Select({
  className = '',
  leading,
  ...rest
}: ComponentProps<'select'> & { leading?: ReactNode }) {
  return (
    <span className={`relative inline-flex min-w-0 ${className}`}>
      {leading && (
        <span className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center">
          {leading}
        </span>
      )}
      <select
        {...rest}
        className={`${field} w-full min-w-0 cursor-pointer appearance-none pr-7 ${leading ? 'pl-6' : ''}`}
      />
      <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11.5px] text-faint">
        ▼
      </span>
    </span>
  )
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div role="tablist" className="flex border-b border-line px-2 text-meta">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={t.value === value}
          onClick={() => onChange(t.value)}
          className={`-mb-px border-b-2 px-2.5 py-2.5 transition-colors ${
            t.value === value
              ? 'border-fg text-fg'
              : 'border-transparent text-muted hover:text-fg'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

/** A destructive action in two clicks. Failures render beside the button, so
    the user reads the backend's refusal. */
export function ConfirmButton({
  label,
  confirmLabel,
  busyLabel,
  onConfirm,
}: {
  label: string
  confirmLabel: string
  busyLabel: string
  onConfirm: () => Promise<unknown>
}) {
  const [armed, setArmed] = useState(false)
  const { busy, error, run } = useAction()

  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])

  const confirm = async () => {
    await run(onConfirm)
    setArmed(false)
  }

  return (
    <span className="inline-flex items-center gap-2">
      {error && <span className="text-xs text-loss">{error}</span>}
      <button
        type="button"
        disabled={busy}
        onClick={() => (armed ? void confirm() : setArmed(true))}
        className={armed ? button.danger : button.small}
      >
        {busy ? busyLabel : armed ? confirmLabel : label}
      </button>
    </span>
  )
}

/** ConfirmButton's heavier sibling: a bordered row whose "Delete…" opens a
    confirmation gated on typing `phrase` back. */
export function DangerZone({
  title,
  summary,
  phrase,
  label,
  busyLabel,
  onConfirm,
  children,
}: {
  title: string
  summary: string
  phrase: string
  label: string
  busyLabel: string
  onConfirm: () => Promise<unknown>
  children: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const { busy, error, setError, run } = useAction()
  const armed = typed.trim().toLowerCase() === phrase.toLowerCase()

  const close = () => {
    setOpen(false)
    setTyped('')
    setError(null)
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-line px-5 py-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm">{title}</span>
          <span className="text-xs text-faint">{summary}</span>
        </div>
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`${button.small} ml-auto !text-loss`}
          >
            Delete…
          </button>
        )}
      </div>
      {open && (
        <div className="flex flex-col gap-3 border-t border-line pt-4">
          {children}
          <div className="flex flex-wrap items-center gap-2">
            <input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={phrase}
              aria-label={`Type ${phrase} to confirm`}
              className={`${field} font-mono`}
            />
            <button
              type="button"
              disabled={!armed || busy}
              onClick={() => void run(onConfirm)}
              className={button.danger}
            >
              {busy ? busyLabel : label}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={close}
              className={button.small}
            >
              Cancel
            </button>
            {!armed && (
              <span className="text-xs text-faint">
                Type <span className="font-mono">{phrase}</span> to enable
              </span>
            )}
          </div>
          {error && <ErrorText>{error}</ErrorText>}
        </div>
      )}
    </div>
  )
}

/** Edit-in-place for one field. `children` is the inline display, `value` the
    raw string. Enter saves (⌘/Ctrl+Enter when `multiline`), Escape cancels. */
export function InlineEdit({
  value,
  onSave,
  label,
  editable = false,
  multiline = false,
  type = 'text',
  placeholder,
  hint,
  inputClass = '',
  children,
}: {
  value: string
  onSave: (next: string) => Promise<unknown>
  label: string
  editable?: boolean
  multiline?: boolean
  type?: 'text' | 'date' | 'url'
  placeholder?: string
  hint?: string
  inputClass?: string
  children: ReactNode
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const { busy, error, setError, run } = useAction()

  const cancel = () => {
    setEditing(false)
    setError(null)
  }

  const save = async () => {
    if (draft === value) return cancel()
    if (await run(() => onSave(draft))) setEditing(false)
  }

  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') cancel()
    else if (e.key === 'Enter' && (!multiline || e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      void save()
    }
  }

  if (!editable) return <>{children}</>

  if (!editing) {
    return (
      <span
        className={`inline-flex gap-1 ${multiline ? 'items-start' : 'items-center'}`}
      >
        {children}
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => {
            setDraft(value)
            setError(null)
            setEditing(true)
          }}
          className={iconButton}
        >
          <PencilIcon />
        </button>
      </span>
    )
  }

  // Not disabled while saving: that would blur it, stranding a rejected save.
  const input = multiline ? (
    <textarea
      autoFocus
      rows={3}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
      className={`${field} h-auto w-full resize-y py-2 text-sm font-normal ${inputClass}`}
    />
  ) : (
    <input
      autoFocus
      type={type}
      value={draft}
      placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={onKeyDown}
      className={`${field} text-sm font-normal ${inputClass}`}
    />
  )

  const actions = (
    <span className="inline-flex flex-wrap items-center gap-1">
      <button
        type="button"
        aria-label="Save"
        title="Save"
        disabled={busy}
        onClick={() => void save()}
        className={`${iconButton} hover:text-win`}
      >
        <CheckIcon />
      </button>
      <button
        type="button"
        aria-label="Cancel"
        title="Cancel"
        disabled={busy}
        onClick={cancel}
        className={`${iconButton} hover:text-loss`}
      >
        <CloseIcon />
      </button>
      {error ? (
        <span className="text-xs font-normal text-loss">{error}</span>
      ) : (
        hint && <span className="text-xs font-normal text-faint">{hint}</span>
      )}
    </span>
  )

  return multiline ? (
    <span className="flex w-full max-w-xl flex-col items-start gap-1">
      {input}
      {actions}
    </span>
  ) : (
    <span className="inline-flex flex-wrap items-center gap-1">
      {input}
      {actions}
    </span>
  )
}
