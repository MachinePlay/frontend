import { useEffect, useRef, type ReactNode } from 'react'
import { ApiError, isUnreachable } from './api'
import { capitalize, formatDate, relativeTime, utcDate } from './format'
import { CloseIcon } from './icons'
import { button, iconButton, page } from './styles'
import { useCopy } from './useCopy'
import { useHydrated } from './useHydrated'

export function Page({
  className = '',
  children,
}: {
  className?: string
  children?: ReactNode
}) {
  return <main className={`${page} ${className}`}>{children}</main>
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <h1 className="text-title font-semibold">{title}</h1>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      {children && (
        <div className="ml-auto flex items-center gap-3">{children}</div>
      )}
    </div>
  )
}

export function SectionHeader({
  title,
  count,
  children,
}: {
  title: ReactNode
  count?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <h2 className="text-section font-semibold">
        {title}
        {count !== undefined && (
          <span className="font-normal text-faint"> {count}</span>
        )}
      </h2>
      {children && (
        <div className="ml-auto flex items-center gap-4 text-sm text-muted">
          {children}
        </div>
      )}
    </div>
  )
}

/** Muted one-liner for empty states. */
export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-sm text-faint">{children}</p>
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <p className="text-meta text-loss">{children}</p>
}

/** "We couldn't load this": unlike NotFound, no trustworthy answer came back. */
export function LoadError({
  what,
  error,
  onRetry,
}: {
  what: string
  error: unknown
  onRetry?: () => void
}) {
  const status = error instanceof ApiError ? error.status : null
  const detail = isUnreachable(error)
    ? 'The API is unreachable — the backend is probably down.'
    : status !== null
      ? `The API answered ${status}.`
      : 'Something went wrong.'
  return (
    <Page className="items-center">
      <div className="mt-16 flex w-full max-w-[480px] flex-col items-center gap-3 rounded-lg border border-line p-6 text-center">
        <p className="text-section font-semibold">Couldn't load {what}</p>
        <p className="text-sm text-muted">{detail}</p>
        {error instanceof Error && !isUnreachable(error) && (
          <p className="num text-xs text-faint">{error.message}</p>
        )}
        {onRetry && (
          <button type="button" onClick={onRetry} className={button.small}>
            Try again
          </button>
        )}
      </div>
    </Page>
  )
}

/** "4m ago" in the browser; the server renders a UTC date. */
export function TimeAgo({ iso, capital = false }: { iso: string; capital?: boolean }) {
  const text = useHydrated() ? relativeTime(iso) : utcDate(iso)
  return <time dateTime={iso}>{capital ? capitalize(text) : text}</time>
}

/** `formatDate` in the browser's timezone; the server renders a UTC date. */
export function DateText({ iso }: { iso: string }) {
  return <time dateTime={iso}>{useHydrated() ? formatDate(iso) : utcDate(iso)}</time>
}

/** Blank until the page's data arrives: client navigations are fast enough not to announce it. */
export function Loading() {
  return <Page />
}

/** Static: the accent alone says "now". */
export function LiveDot() {
  return (
    <span aria-hidden className="h-[7px] w-[7px] shrink-0 rounded-full bg-accent" />
  )
}

export function StatusDot({
  online,
  size = 8,
}: {
  online: boolean
  size?: number
}) {
  return (
    <span
      aria-label={online ? 'online' : 'offline'}
      style={{ width: size, height: size }}
      className={`inline-block shrink-0 rounded-full ${online ? 'bg-win' : 'bg-faint/60'}`}
    />
  )
}

export function TagPills({
  tags,
  small = false,
}: {
  tags: string[]
  small?: boolean
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {tags.map((tag) => (
        <span
          key={tag}
          className={`rounded-full border border-line text-muted ${
            small ? 'px-2 py-px text-[11.5px]' : 'px-2.5 py-0.5 text-xs'
          }`}
        >
          {tag}
        </span>
      ))}
    </span>
  )
}

/** A thin single-fill bar, for list rows. */
export function ThinProgress({ done, total }: { done: number; total: number }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="h-[3px] min-w-8 flex-1 overflow-hidden rounded-sm bg-track">
        <div
          className="h-full bg-muted"
          style={{ width: `${total ? (100 * done) / total : 0}%` }}
        />
      </div>
      <span className="num whitespace-nowrap text-xs text-faint">
        {done}/{total}
      </span>
    </div>
  )
}

/** A labelled 0–100% bar; `detail` replaces the "NN%" readout. */
export function Meter({
  label,
  percent,
  detail,
  accent = false,
  large = false,
}: {
  label: string
  percent: number
  detail?: string
  accent?: boolean
  large?: boolean
}) {
  const pct = Math.max(0, Math.min(100, percent))
  return (
    <div className={`flex min-w-0 flex-1 flex-col ${large ? 'gap-2' : 'gap-1.5'}`}>
      <div className={`flex justify-between gap-2 ${large ? 'text-meta' : 'text-xs'}`}>
        <span className="text-faint">{label}</span>
        <span className="num truncate">{detail ?? `${pct.toFixed(0)}%`}</span>
      </div>
      <div className={`overflow-hidden rounded-full bg-track ${large ? 'h-1.5' : 'h-1'}`}>
        <div
          className={`h-full transition-[width] duration-500 ${accent ? 'bg-accent' : 'bg-muted'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

/** A shell command with a prompt and a Copy button. */
export function CommandLine({ command }: { command: string }) {
  const [copied, copy] = useCopy()
  return (
    <div className="flex items-center gap-3 font-mono text-sm">
      <span className="text-faint">$</span>
      <code className="min-w-0 flex-1 overflow-x-auto whitespace-pre">{command}</code>
      <button
        type="button"
        onClick={() => void copy(command)}
        className="font-sans text-xs text-muted transition-colors hover:text-fg"
      >
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  )
}

/** A freshly minted API token: shown once, with a copy button. */
export function FreshToken({ token }: { token: string }) {
  const [copied, copy] = useCopy()
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <code className="num min-w-0 flex-1 break-all rounded border border-line-strong bg-bg px-3.5 py-2.5 text-sm">
          {token}
        </code>
        <button
          type="button"
          onClick={() => void copy(token)}
          className={`${button.primary} h-auto min-h-[42px] px-4`}
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="text-meta text-accent">
        Copy it now — it won't be shown again.
      </p>
    </div>
  )
}

/** A native modal dialog: Escape and a backdrop click close it. */
export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-[640px] rounded-lg border border-line bg-bg p-0 text-fg backdrop:bg-black/60"
    >
      {open && (
        <div className="flex flex-col gap-5 p-6">
          <div className="flex items-center">
            <h2 className="text-section font-semibold">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className={`${iconButton} ml-auto`}
            >
              <CloseIcon />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}
