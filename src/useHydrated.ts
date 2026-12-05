import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** False on the server and while hydrating: gate output that depends on the
    clock or the timezone, which differ between the two. */
export const useHydrated = (): boolean =>
  useSyncExternalStore(subscribe, () => true, () => false)
