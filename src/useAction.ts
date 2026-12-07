import { useState } from 'react'

export const errorMessage = (e: unknown): string =>
  e instanceof Error ? e.message : String(e)

/** An async action's `busy` flag and last error. `run` resolves to whether the
    action succeeded; one that navigates away should await the navigation, so
    the control stays busy until the page changes. */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true)
    setError(null)
    try {
      await action()
      return true
    } catch (e) {
      setError(errorMessage(e))
      return false
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, setError, run }
}
