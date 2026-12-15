import { Outlet } from 'react-router'
import { useAuth } from '../auth-context'
import { button } from '../styles'
import { Loading, Page } from '../ui'
import NotFound from './NotFound'

export default function AdminLayout() {
  const { user, loading, login } = useAuth()
  if (loading) return <Loading />
  if (!user) {
    return (
      <Page className="items-center sm:!pt-36">
        <button type="button" onClick={login} className={`${button.primary} h-[34px] px-4`}>
          Sign in with GitHub
        </button>
      </Page>
    )
  }
  if (!user.is_admin) return <NotFound />
  return <Outlet />
}
