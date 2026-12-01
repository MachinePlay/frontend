import { useEffect, useRef, useState } from 'react'
import {
  fetchHumanGame,
  playStreamUrl,
  type HumanGame,
  type PlayEvent,
} from './api'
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
    const es = new EventSource(playStreamUrl(id))
    es.onopen = () => {
      setConnected(true)
      // The backend sends its tail again on every connection.
      setUciLines([])
    }
    es.onerror = () => setConnected(false)
    es.onmessage = (e) => {
      const event: PlayEvent = JSON.parse(e.data)
      if (event.type === 'state') {
        setGame(event.game)
        if (!event.game.thinking) setLiveSearch(null)
      } else if (event.type === 'engine_info') {
        setLiveSearch({ side: event.side, ply: event.ply, info: event.info })
      } else {
        const batch = tag(event.lines, nextSeq)
        setUciLines((prev) => [...prev, ...batch].slice(-UCI_LIMIT))
      }
    }
    return () => es.close()
  }, [id, playing])

  return { loadError, game, connected, liveSearch, uciLines }
}
