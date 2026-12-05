import { StrictMode, useState, type ReactNode } from 'react'
import { isRouteErrorResponse, Links, Meta, Outlet, Scripts, ScrollRestoration } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Route } from './+types/root'
import { AuthProvider } from './auth'
import { DEFAULT_DESCRIPTION } from './meta'
import NotFound from './pages/NotFound'
import { Page } from './ui'
import './index.css'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.brown.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@100..700&display=swap"
          rel="stylesheet"
        />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
        <script
          data-goatcounter="https://stats.machineplay.org/count"
          async
          src="https://stats.machineplay.org/count.js"
        />
      </body>
    </html>
  )
}

export const meta: Route.MetaFunction = () => [
  { title: 'MachinePlay' },
  { name: 'description', content: DEFAULT_DESCRIPTION },
]

export default function App() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 15_000,
            retry: 1,
          },
        },
      }),
  )
  return (
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />
  const message = error instanceof Error ? error.message : String(error)
  return (
    <Page className="items-center !gap-5 text-center sm:!pt-36">
      <h1 className="text-xl font-semibold">Something went wrong</h1>
      <p className="num max-w-[560px] text-meta text-muted">{message}</p>
    </Page>
  )
}
