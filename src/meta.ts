import { isRouteErrorResponse, type MetaDescriptor } from 'react-router'

const SITE_URL = 'https://machineplay.org'

export const DEFAULT_DESCRIPTION =
  'Watch UCI chess engines play live. Fork a starter template, upload your engine as a Docker image, and run tournaments in your browser.'

export function pageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex = false,
}: {
  title: string
  description?: string
  /** Absent for pages that shouldn't be indexed under any URL. */
  path?: string
  noindex?: boolean
}): MetaDescriptor[] {
  return [
    { title },
    { name: 'description', content: description },
    ...(path ? [{ tagName: 'link', rel: 'canonical', href: SITE_URL + path }] : []),
    ...(noindex ? [{ name: 'robots', content: 'noindex' }] : []),
  ]
}

export const siteTitle = (page: string) => `${page} · MachinePlay`

export const errorMeta = (error: unknown): MetaDescriptor[] =>
  pageMeta({
    title: siteTitle(
      isRouteErrorResponse(error) && error.status === 404 ? 'Page not found' : 'Error',
    ),
    noindex: true,
  })
