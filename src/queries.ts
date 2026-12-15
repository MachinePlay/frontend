import { queryOptions } from '@tanstack/react-query'
import {
  checkHandle,
  fetchAdminUsers,
  fetchBooks,
  fetchEngineByName,
  fetchEngines,
  fetchGame,
  fetchGames,
  fetchHumanGame,
  fetchMe,
  fetchPendingSignup,
  fetchResources,
  fetchRunner,
  fetchRunners,
  fetchTokens,
  fetchTournament,
  fetchTournamentGames,
  fetchTournaments,
  fetchUserProfile,
  type GameStatus,
} from './api'

/** Every query the site makes, so keys, fetchers and cache times can't drift. */
export const queries = {
  me: () =>
    queryOptions({ queryKey: ['me'], queryFn: fetchMe, staleTime: Infinity, retry: false }),
  pendingSignup: () =>
    queryOptions({ queryKey: ['pending-signup'], queryFn: fetchPendingSignup, staleTime: Infinity }),
  handle: (login: string) =>
    queryOptions({ queryKey: ['handle', login], queryFn: () => checkHandle(login), staleTime: 10_000 }),
  tokens: () => queryOptions({ queryKey: ['tokens'], queryFn: fetchTokens }),
  profile: (login: string) =>
    queryOptions({ queryKey: ['profile', login], queryFn: () => fetchUserProfile(login) }),

  engines: () => queryOptions({ queryKey: ['engines'], queryFn: fetchEngines }),
  engine: (login: string, name: string) =>
    queryOptions({
      queryKey: ['engine', login, name],
      queryFn: () => fetchEngineByName(login, name),
    }),

  games: () => queryOptions({ queryKey: ['games'], queryFn: fetchGames }),
  game: (id: string) => queryOptions({ queryKey: ['game', id], queryFn: () => fetchGame(id) }),
  humanGame: (id: string) =>
    queryOptions({ queryKey: ['human-game', id], queryFn: () => fetchHumanGame(id) }),

  runners: () => queryOptions({ queryKey: ['runners'], queryFn: fetchRunners, staleTime: 5_000 }),
  runner: (id: string) =>
    queryOptions({ queryKey: ['runner', id], queryFn: () => fetchRunner(id), staleTime: 5_000 }),

  /** Polled fast while a `du` runs, then once a minute. */
  resources: () =>
    queryOptions({
      queryKey: ['admin-resources'],
      queryFn: fetchResources,
      refetchInterval: (q) => (q.state.data?.disk_usage.measuring ? 3_000 : 60_000),
    }),

  adminUsers: () => queryOptions({ queryKey: ['admin-users'], queryFn: fetchAdminUsers }),

  // Static for the life of a deploy.
  books: () => queryOptions({ queryKey: ['books'], queryFn: fetchBooks, staleTime: Infinity }),

  tournaments: () => queryOptions({ queryKey: ['tournaments'], queryFn: fetchTournaments }),
  tournament: (id: string) =>
    queryOptions({ queryKey: ['tournament', id], queryFn: () => fetchTournament(id) }),
  /** The few games MoreFromTournament shows of one status. */
  tournamentPreview: (id: string, status: GameStatus, limit: number) =>
    queryOptions({
      queryKey: ['tournament-games', id, status, 'preview'],
      queryFn: () => fetchTournamentGames(id, { status, limit, offset: 0 }),
    }),
}

/** Prefixes, to invalidate a family of queries at once. */
export const queryPrefix = {
  runner: ['runner'],
  tournamentGames: (id: string) => ['tournament-games', id],
}
