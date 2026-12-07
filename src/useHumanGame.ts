import { useEffect, useRef, useState } from 'react'
import {
  fetchHumanGame,
  playStreamUrl,
  type HumanGame,
  type PlayEvent,
} from './api'
import { openStream } from './stream'
import { UCI_LIMIT, tag, type LiveSearch, type LoggedLine } from './useGame'

/** One human game's live state: the initial fetch, then SSE while playing. */
export function useHumanGame(id: string) {
  const [loadError, setLoadError] = useState<unknown>(null)
  const [game, setGame] = useState<HumanGame | null>(null)
  const [connected, setConnected] = useState(true)
  const [liveSearch, setLiveSearch] = useState<LiveSearch | null>(null)
  const [uciLines, setUciLines] = useState<LoggedLine[]>([])
  const nextSeq = useRef(0)

  useEffect(() => {
    let cancelled = false
    fetchHumanGame(id)
      .then((g) => {
        if (!cancelled) setGame(g)
      })
      .catch((e: unknown) => {
        if (!cancelled) setLoadError(e)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const playing = game?.status === 'playing'
  useEffect(() => {
    if (!playing) return
    const stream = openStream<PlayEvent>(playStreamUrl(id), {
      onOpen: () => {
        setConnected(true)
        // The backend sends its tail again on every connection.
        setUciLines([])
      },
      onDown: () => setConnected(false),
      onEvent: (event) => {
        if (event.type === 'state') {
          setGame(event.game)
          if (!event.game.thinking) setLiveSearch(null)
        } else if (event.type === 'engine_info') {
          setLiveSearch({ side: event.side, ply: event.ply, info: event.info })
        } else {
          const batch = tag(event.lines, nextSeq)
          setUciLines((prev) => [...prev, ...batch].slice(-UCI_LIMIT))
        }
      },
    })
    return () => stream.close()
  }, [id, playing])

  return { loadError, game, connected, liveSearch, uciLines }
}
