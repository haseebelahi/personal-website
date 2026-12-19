/**
 * The identity block shown on landing, derived from content rather than
 * hardcoded prose. Everything here comes from frontmatter or the first
 * heading of `about.md`, plus the current role from `experience/`.
 */

import type { VDir } from '../vfs/types.ts'
import { isDir, isFile } from '../vfs/types.ts'
import { lookup } from '../vfs/resolve.ts'

export interface Welcome {
  name: string
  title: string
  summary: string
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function deriveWelcome(root: VDir): Welcome {
  const about = lookup(root, '/about.md')
  const meta = about && isFile(about) ? about.meta : {}
  const content = about && isFile(about) ? about.content : ''

  const heading = /^#\s+(.+)$/m.exec(content)?.[1]?.trim()
  const name = heading || 'Haseeb Elahi'

  const experience = lookup(root, '/experience')
  let currentCompany = ''
  if (experience && isDir(experience)) {
    const current = experience.children.find(
      (entry) =>
        isFile(entry) &&
        typeof entry.meta.period === 'string' &&
        /present|current|now/i.test(entry.meta.period),
    )
    if (current && isFile(current)) currentCompany = text(current.meta.title)
  }

  const title = [text(meta.role), currentCompany, text(meta.location)]
    .filter(Boolean)
    .join(' · ')

  const summary =
    text(meta.tagline) ||
    text(meta.description) ||
    content
      .split('\n')
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith('#') && !line.startsWith('>')) ||
    ''

  return { name, title, summary }
}
