import { Terminal } from '@/components/Terminal'
import { getFilesystem } from '@/lib/content'

export default function Home() {
  // The tree is built on the server and handed to the client whole: the whole
  // site is a few kilobytes of markdown, so every `cat` is instant and offline.
  //
  // The redirect for visitors who chose the plain site runs from the root
  // layout's head, not here — see MODE_REDIRECT_SCRIPT.
  const root = getFilesystem()
  return <Terminal root={root} />
}
