import type { Metadata } from 'next'

import { Terminal } from '@/components/Terminal'
import { getFilesystem } from '@/lib/content'

/**
 * The shell at `/terminal`.
 *
 * The plain site lives at `/`; this is the version that presents as a working
 * terminal — same content, different interface, shareable `?c=` deep links.
 */

export const metadata: Metadata = {
  title: 'Terminal',
  description:
    'The terminal version of Haseeb Elahi’s site: type `ls`, `cat about.md`, `code`, or `claude` to explore. Same content as the plain site, as a working shell.',
  alternates: { canonical: '/terminal' },
  openGraph: {
    title: 'haseeb — terminal',
    description: 'A personal site you explore with a shell. Try `ls`.',
    url: '/terminal',
    type: 'website',
    images: ['/opengraph-image'],
  },
}

export default function TerminalPage() {
  // The tree is built on the server and handed to the client whole: the whole
  // site is a few kilobytes of markdown, so every `cat` is instant and offline.
  const root = getFilesystem()
  return <Terminal root={root} />
}
