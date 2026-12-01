import { useCallback, useEffect, useRef, useState } from 'react'

const isTyping = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName) ||
    target.isContentEditable)

/** Walking a game by arrow keys, wheel over `boardRef` or `jumpTo`. `viewPly`
    is null while following the latest move of a live game. */
export function usePlyNav(plies: number, live: boolean) {
  const [viewPly, setViewPly] = useState<number | null>(null)
  const boardRef = useRef<HTMLDivElement | null>(null)

  const settle = useCallback(
    (ply: number): number | null => {
      const clamped = Math.max(0, Math.min(plies, ply))
      return clamped === plies && live ? null : clamped
    },
    [plies, live],
  )
  const jumpTo = useCallback((ply: number) => setViewPly(settle(ply)), [settle])
  const step = useCallback(
    (delta: number) => setViewPly((now) => settle((now ?? plies) + delta)),
    [settle, plies],
  )

  // Wheel over the board walks the game, as on lichess. Native and non-passive:
  // React's `onWheel` is passive and can't stop the page scrolling.
  useEffect(() => {
    const board = boardRef.current
    if (!board) return
    let last = 0
    const onWheel = (e: WheelEvent) => {
      if (!e.deltaY) return
      e.preventDefault()
      // A trackpad flick is dozens of events; a mouse notch should be one ply.
      if (e.timeStamp - last < 30) return
      last = e.timeStamp
      step(e.deltaY > 0 ? 1 : -1)
    }
    board.addEventListener('wheel', onWheel, { passive: false })
    return () => board.removeEventListener('wheel', onWheel)
  }, [step])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      if (e.key === 'ArrowLeft') step(-1)
      else if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowUp' || e.key === 'Home') jumpTo(0)
      else if (e.key === 'ArrowDown' || e.key === 'End') jumpTo(plies)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [plies, jumpTo, step])

  return { boardRef, viewPly, activePly: Math.min(viewPly ?? plies, plies), jumpTo }
}
