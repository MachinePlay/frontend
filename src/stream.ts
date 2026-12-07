const MIN_DELAY_MS = 1_000
const MAX_DELAY_MS = 30_000

export type StreamHandlers<T> = {
  onEvent: (event: T) => void
  /** `reopened` on every connection after the first: refetch what it missed. */
  onOpen?: (reopened: boolean) => void
  /** Lost; it comes back by itself. */
  onDown?: () => void
}

export type Stream = {
  close: () => void
  /** Start over, for a client that noticed a gap: the server snapshots again. */
  reopen: () => void
}

/** An SSE stream that never gives up. EventSource retries a dropped
    connection itself, but closes for good on a non-200 such as nginx's 502
    during a backend restart; this opens a new one, with backoff. */
export function openStream<T>(url: string, handlers: StreamHandlers<T>): Stream {
  let source: EventSource
  let opened = false
  let closed = false
  let delay = MIN_DELAY_MS
  let timer: ReturnType<typeof setTimeout> | undefined

  const connect = () => {
    const es = new EventSource(url)
    source = es
    es.onopen = () => {
      delay = MIN_DELAY_MS
      handlers.onOpen?.(opened)
      opened = true
    }
    es.onmessage = (e: MessageEvent<string>) => handlers.onEvent(JSON.parse(e.data) as T)
    es.onerror = () => {
      if (closed) return
      handlers.onDown?.()
      if (es.readyState !== EventSource.CLOSED) return
      timer = setTimeout(connect, Math.random() * delay)
      delay = Math.min(delay * 2, MAX_DELAY_MS)
    }
  }
  connect()

  return {
    close: () => {
      closed = true
      clearTimeout(timer)
      source.close()
    },
    reopen: () => {
      clearTimeout(timer)
      source.close()
      connect()
    },
  }
}
