export type Doc = {
  // '' is the index page, at /docs itself.
  slug: string
  title: string
  description: string
  // Shown with a banner: the page is published but parts of it are marked TODO.
  draft: boolean
}

export const DOCS: Doc[] = [
  {
    slug: '',
    title: 'About MachinePlay.org',
    description:
      'What MachinePlay is and how it works: engines as Docker images, the runners that play them, live games and tournaments.',
    draft: false,
  },
  {
    slug: 'engine-tutorial',
    title: 'Engine tutorial',
    description:
      'Build a chess engine in Python on top of python-chess, then upload it to MachinePlay and watch it play.',
    draft: true,
  },
  {
    slug: 'add-runner',
    title: 'Add a runner',
    description:
      'Run MachinePlay games on your own machine: what a runner does and how to connect one.',
    draft: true,
  },
]

export function docPath(doc: Doc): string {
  return doc.slug ? `/docs/${doc.slug}` : '/docs'
}

export type TocEntry = { id: string; text: string; depth: number }
