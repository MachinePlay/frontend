import { data, type HeadersFunction } from 'react-router'
import { isNotFound } from './api'

// Seconds nginx keeps a render (X-Accel-Expires, which it doesn't forward).
export const CACHE = {
  docs: 86400,
  finished: 86400,
  liveGame: 5,
  live: 20,
  page: 60,
  notFound: 10,
}

export const cacheFor = (seconds: number) => ({ 'X-Accel-Expires': String(seconds) })

/** A loader's result: `fetchedAt` tells react-query how old a cached render is. */
export const cached = <T extends object>(value: T, seconds: number) =>
  data({ ...value, fetchedAt: Date.now() }, { headers: cacheFor(seconds) })

export const notFound = () => data(null, { status: 404, headers: cacheFor(CACHE.notFound) })

/** Awaits `request`, turning the backend's 404 into this page's. */
export async function orNotFound<T>(request: Promise<T>): Promise<T> {
  try {
    return await request
  } catch (e) {
    if (isNotFound(e)) throw notFound()
    throw e
  }
}

export const loaderHeaders: HeadersFunction = ({ loaderHeaders }) => loaderHeaders

/** Client navigations skip the server; the page's queries fetch for themselves. */
export const skipServer = () => null
