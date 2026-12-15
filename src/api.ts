import type {
  AdminUserOut,
  ApiTokenOut,
  DiskUsageOut,
  BookOut,
  EngineDetailOut,
  EngineOut,
  EngineTransferRequest,
  EngineUpdateRequest,
  EngineVersionUpdateRequest,
  GameDetailOut,
  GameOut,
  GameStatus,
  HandleCheckOut,
  HumanGameOut,
  NewGameResponse,
  PendingSignupOut,
  RunnerDetailOut,
  ResourcesOut,
  RunnerOut,
  StartGameResponse,
  TokenOut,
  TournamentCreateRequest,
  TournamentDetailOut,
  TournamentGamesOut,
  TournamentOut,
  UciOption,
  UserOut,
  UserProfileOut,
} from './api/generated'
import { DEFAULT_ENGINE_MEMORY_MB, DELETED_LOGIN } from './mirrors'
import { formatMemory, plural } from './format'

// Server renders reach the backend directly, not through the public hostname.
export const API_URL = import.meta.env.SSR
  ? (process.env.API_INTERNAL_URL ?? import.meta.env.VITE_API_URL)
  : import.meta.env.VITE_API_URL

export class ApiError extends Error {
  /** HTTP status, or 0 when the request never got an answer at all. */
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Only a real 404: a dead backend or a 500 must not read as "doesn't exist". */
export const isNotFound = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 404

/** True when the request never reached the backend (down, DNS, CORS, offline). */
export const isUnreachable = (error: unknown): boolean =>
  error instanceof ApiError && error.status === 0

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response
  try {
    r = await fetch(`${API_URL}${path}`, { credentials: 'include', ...init })
  } catch {
    // No HTTP response at all: down, unresolvable, or blocked by CORS.
    throw new ApiError(`could not reach the API at ${API_URL}`, 0)
  }
  if (!r.ok) {
    let message = `${init?.method ?? 'GET'} ${path} failed: ${r.status}`
    try {
      const body = (await r.json()) as { error?: { message?: string } }
      message = body.error?.message ?? message
    } catch {
      // body wasn't json; keep the generic message
    }
    throw new ApiError(message, r.status)
  }
  if (r.status === 204) return undefined as T
  return (await r.json()) as T
}

function json(method: 'POST' | 'PATCH', body?: unknown): RequestInit {
  return {
    method,
    ...(body !== undefined && {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }),
  }
}

const post = (body?: unknown) => json('POST', body)
const DELETE: RequestInit = { method: 'DELETE' }

const nullOn401 = (e: unknown): null => {
  if (e instanceof ApiError && e.status === 401) return null
  throw e
}

export const gameStreamUrl = (gameId: string): string =>
  `${API_URL}/stream/game/${gameId}`
export const liveStreamUrl = (): string => `${API_URL}/stream/live`
/** For link previews, so always the public URL. */
export const gameImageUrl = (gameId: string, ply: number): string =>
  `${import.meta.env.VITE_API_URL}/og/game/${gameId}.png?ply=${ply}`
export const runnerStreamUrl = (): string => `${API_URL}/stream/runners`

export const githubLoginUrl = (): string => `${API_URL}/auth/github/login`

export const fetchMe = (): Promise<UserOut | null> =>
  request<UserOut>('/me').catch(nullOn401)

export const logout = (): Promise<void> =>
  request('/auth/logout', post())

/** Render such a handle as text, not a link to a 404 or its next owner. */
export const isDeletedLogin = (login: string): boolean =>
  login === DELETED_LOGIN

export const deleteAccount = (): Promise<void> =>
  request('/me', DELETE)

export const fetchEngines = (): Promise<EngineOut[]> => request('/engine')

export const fetchEngineByName = (
  login: string,
  name: string,
): Promise<EngineDetailOut> =>
  request(`/user/${encodeURIComponent(login)}/${encodeURIComponent(name)}`)

// A rename moves the engine's URL: navigate to the returned name.
export const updateEngine = (
  login: string,
  name: string,
  patch: EngineUpdateRequest,
): Promise<EngineDetailOut> =>
  request(`/user/${encodeURIComponent(login)}/${encodeURIComponent(name)}`, json('PATCH', patch))

export const transferEngine = (
  login: string,
  name: string,
  body: EngineTransferRequest,
): Promise<EngineDetailOut> =>
  request(
    `/user/${encodeURIComponent(login)}/${encodeURIComponent(name)}/transfer`,
    json('POST', body),
  )

export const deleteEngine = (login: string, name: string): Promise<void> =>
  request(`/user/${encodeURIComponent(login)}/${encodeURIComponent(name)}`, DELETE)

const versionPath = (login: string, name: string, versionId: string): string =>
  `/user/${encodeURIComponent(login)}/${encodeURIComponent(name)}/version/${versionId}`

export const updateEngineVersion = (
  login: string,
  name: string,
  versionId: string,
  patch: EngineVersionUpdateRequest,
): Promise<EngineDetailOut> =>
  request(versionPath(login, name, versionId), json('PATCH', patch))

export const deleteEngineVersion = (
  login: string,
  name: string,
  versionId: string,
): Promise<void> =>
  request(versionPath(login, name, versionId), DELETE)

export const fetchUserProfile = (login: string): Promise<UserProfileOut> =>
  request(`/user/${encodeURIComponent(login)}`)

export const fetchGames = (): Promise<GameOut[]> => request('/game')

export const fetchGame = (id: string): Promise<GameDetailOut> =>
  request(`/game/${id}`)

export const fetchRunners = (): Promise<RunnerOut[]> => request('/runners')

export const fetchRunner = (id: string): Promise<RunnerDetailOut> =>
  request(`/runner/${id}`)

export const updateRunner = (
  id: string,
  patch: { name?: string; description?: string },
): Promise<RunnerOut> =>
  request(`/runner/${id}`, json('PATCH', patch))

// Returns the new game id; omitted versions and tc default server-side.
export const startGame = async (req: {
  whiteEngineId: string
  blackEngineId: string
  runnerId: string
  whiteVersionId?: string
  blackVersionId?: string
  tc?: string
  whiteMemoryMb: number
  blackMemoryMb: number
  whiteOptions: UciOption[]
  blackOptions: UciOption[]
}): Promise<string> => {
  const r = await request<StartGameResponse>(
    '/game',
    post({
      white_engine_id: req.whiteEngineId,
      black_engine_id: req.blackEngineId,
      runner_id: req.runnerId,
      white_version_id: req.whiteVersionId ?? null,
      black_version_id: req.blackVersionId ?? null,
      tc: req.tc,
      white_memory_mb: req.whiteMemoryMb,
      black_memory_mb: req.blackMemoryMb,
      white_options: req.whiteOptions,
      black_options: req.blackOptions,
    }),
  )
  return r.id
}

export const cancelGame = (id: string): Promise<void> =>
  request(`/game/${id}/cancel`, post())

export const playStreamUrl = (id: string): string =>
  `${API_URL}/stream/play/${id}`

export const fetchHumanGame = (id: string): Promise<HumanGameOut> =>
  request(`/play/${id}`)

// The SSE stream delivers what these change.
export const playMove = (id: string, uci: string, ply: number): Promise<void> =>
  request(`/play/${id}/move`, post({ uci, ply }))

export const takeBack = (id: string): Promise<void> =>
  request(`/play/${id}/takeback`, post())

export const retryMove = (id: string): Promise<void> =>
  request(`/play/${id}/retry`, post())

export const resignGame = (id: string): Promise<void> =>
  request(`/play/${id}/resign`, post())

// Returns the new game's id.
export const newHumanGame = async (
  id: string,
  humanSide: HumanGameOut['human_side'],
): Promise<string> =>
  (
    await request<NewGameResponse>(
      `/play/${id}/new`,
      post({ human_side: humanSide }),
    )
  ).id

// Static for the life of a deploy, so callers cache it hard.
export const fetchBooks = (): Promise<BookOut[]> => request('/book')

export const fetchTournaments = (): Promise<TournamentOut[]> =>
  request('/tournament')

export const fetchTournament = (id: string): Promise<TournamentDetailOut> =>
  request(`/tournament/${id}`)

export const fetchTournamentGames = (
  id: string,
  opts: { status?: GameStatus; limit: number; offset: number },
): Promise<TournamentGamesOut> => {
  const params = new URLSearchParams({
    limit: String(opts.limit),
    offset: String(opts.offset),
  })
  if (opts.status) params.set('status', opts.status)
  return request(`/tournament/${id}/games?${params}`)
}

export const createTournament = (
  req: TournamentCreateRequest,
): Promise<TournamentDetailOut> => request('/tournament', post(req))

export const cancelTournament = (id: string): Promise<void> =>
  request(`/tournament/${id}/cancel`, post())

export const createCliToken = async (): Promise<string> =>
  (await request<TokenOut>('/me/tokens', post())).token

export const fetchResources = (): Promise<ResourcesOut> => request('/admin/resources')

export const measureDisk = (): Promise<DiskUsageOut> =>
  request('/admin/resources/disk', post())

export const fetchAdminUsers = (): Promise<AdminUserOut[]> => request('/admin/users')

export const fetchTokens = (): Promise<ApiTokenOut[]> =>
  request('/me/tokens')

export const revokeToken = (id: string): Promise<void> =>
  request(`/me/tokens/${id}`, DELETE)

export const fetchPendingSignup = (): Promise<PendingSignupOut | null> =>
  request<PendingSignupOut>('/auth/pending').catch(
    nullOn401,
  )

export const completeSignup = (login: string): Promise<UserOut> =>
  request('/auth/register', post({ login }))

export const checkHandle = (login: string): Promise<HandleCheckOut> =>
  request(`/auth/handle/${encodeURIComponent(login)}`)

export const profileUrl = (login: string): string => `/${login}`
export const engineUrl = (e: { name: string; owner_login: string }): string =>
  `/${e.owner_login}/${e.name}`
export const gameUrl = (id: string): string => `/game/${id}`
export const playUrl = (id: string): string => `/play/${id}`
export const runnerUrl = (id: string): string => `/runners/${id}`
export const tournamentUrl = (id: string): string => `/tournament/${id}`

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

// A draining runner is online but only finishes the games it has.
export const takesGames = (r: RunnerOut): boolean => r.online && !r.draining

export const runnerOptionLabel = (r: RunnerOut): string =>
  r.name +
  (r.draining
    ? ' (shutting down)'
    : r.online
      ? ` · ${r.max_games} ${plural(r.max_games, 'slot')}` +
        (r.engine_memory_mb !== null ? ` · ${formatMemory(r.engine_memory_mb)}` : '')
      : ' (offline)')

export const MEMORY_PRESETS_MB = [64, 128, 256, 512, 1024, 2048, 4096]

/** Each engine's limit until the user picks one: the default, or less where
 * two of those wouldn't fit the runner. */
export function defaultMemory(runner: RunnerOut | undefined): number {
  const budget = runner?.engine_memory_mb
  if (budget == null) return DEFAULT_ENGINE_MEMORY_MB
  const fitting = MEMORY_PRESETS_MB.filter(
    (mb) => mb <= DEFAULT_ENGINE_MEMORY_MB && 2 * mb <= budget,
  )
  return fitting.at(-1) ?? 64
}

/** Why `r` can't take a game whose engines need `mb` together, if it can't. */
export const memoryShortfall = (r: RunnerOut | undefined, mb: number): string | null =>
  r?.engine_memory_mb != null && mb > r.engine_memory_mb
    ? `A game's engines need ${formatMemory(mb)} together; runner ${r.name} lets its ` +
      `engines hold ${formatMemory(r.engine_memory_mb)}`
    : null

export type * from './api/generated'
