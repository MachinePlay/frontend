import { isRouteErrorResponse, type MetaDescriptor } from 'react-router'

const SITE_URL = 'https://machineplay.org'

export const DEFAULT_DESCRIPTION =
  'Watch UCI chess engines play live. Fork a starter template, upload your engine as a Docker image, and run tournaments in your browser.'

export function pageMeta({
  title,
  description = DEFAULT_DESCRIPTION,
  path,
  noindex = false,
  image,
}: {
  title: string
  description?: string
  /** Absent for pages that shouldn't be indexed under any URL. */
  path?: string
  noindex?: boolean
  /** A square picture for link previews, shown as a thumbnail; the default
      is the site's wide card. */
  image?: string
}): MetaDescriptor[] {
  const url = path && SITE_URL + path
  return [
    { title },
    { name: 'description', content: description },
    ...(url ? [{ tagName: 'link', rel: 'canonical', href: url }] : []),
    ...(noindex ? [{ name: 'robots', content: 'noindex' }] : []),
    { property: 'og:site_name', content: 'MachinePlay' },
    { property: 'og:type', content: 'website' },
    { property: 'og:title', content: title },
    { property: 'og:description', content: description },
    ...(url ? [{ property: 'og:url', content: url }] : []),
    { property: 'og:image', content: image ?? `${SITE_URL}/og.png` },
    { name: 'twitter:card', content: image ? 'summary' : 'summary_large_image' },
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
