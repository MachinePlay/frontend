import { isRouteErrorResponse } from 'react-router'
import { errorMessage } from './useAction'
import NotFound from './pages/NotFound'
import { Page } from './ui'

export function ErrorPage({ error }: { error: unknown }) {
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  const message = errorMessage(error)
  return (
    <Page className="items-center !gap-5 text-center sm:!pt-36">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="num max-w-[560px] text-meta text-muted">{message}</p>
    </Page>
  )
}
