import type { ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { queries } from './queries'
import { githubLoginUrl, logout as apiLogout, type UserOut } from './api'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const { data: user = null, isPending: loading } = useQuery(queries.me())

  const setUser = (next: UserOut | null) => {
    if (next === null) {
      // Drop what the old session could see, such as its tokens.
      void queryClient.resetQueries({ predicate: (q) => q.queryKey[0] !== 'me' })
    }
    queryClient.setQueryData(queries.me().queryKey, next)
  }

  const login = () => {
    window.location.href = githubLoginUrl()
  }

  const logout = async () => {
    await apiLogout()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  )
}
