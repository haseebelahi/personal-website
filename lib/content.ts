import 'server-only'

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import matter from 'gray-matter'

import { isDir } from './vfs/types.ts'
import type { FileMeta, VDir, VFile, VNode } from './vfs/types.ts'
import { lookup } from './vfs/resolve.ts'

const CONTENT_ROOT = path.join(process.cwd(), 'content')

/**
 * Last-commit timestamps for every tracked file under `content/`, keyed by
 * repo-relative path.
 *
 * File mtimes are useless on a CI checkout — every file looks like it was
 * written at deploy time — so `ls -l` reads from git history instead. A single
 * `git log` walk covers the whole tree; if git is unavailable (no repo, shallow
 * clone, tarball deploy) the map is empty and callers fall back to mtime.
 */
function gitTimestamps(): Map<string, string> {
  const dates = new Map<string, string>()
  let out: string
  try {
    out = execFileSync(
      'git',
      ['log', '--pretty=format:\x00%cI', '--name-only', '--', 'content'],
      { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    )
  } catch {
    return dates
  }

  let current: string | null = null
  for (const raw of out.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('\x00')) {
      current = line.slice(1)
    } else if (current && !dates.has(line)) {
      // Commits arrive newest-first, so the first sighting wins.
      dates.set(line, current)
    }
  }
  return dates
}

function toSlug(relPath: string): string {
  return relPath.replace(/\.md$/, '')
}

/** Directories, then files; each group by `order` then name. */
function compareNodes(a: VNode, b: VNode): number {
  if (a.kind !== b.kind) return a.kind === 'dir' ? -1 : 1
  const ao = a.meta.order ?? Number.MAX_SAFE_INTEGER
  const bo = b.meta.order ?? Number.MAX_SAFE_INTEGER
  if (ao !== bo) return ao - bo
  return a.name.localeCompare(b.name)
}

function readDir(absDir: string, vfsPath: string, dates: Map<string, string>): VNode[] {
  const entries = fs.readdirSync(absDir, { withFileTypes: true })
  const nodes: VNode[] = []

  for (const entry of entries) {
    const abs = path.join(absDir, entry.name)
    const childPath = vfsPath === '/' ? `/${entry.name}` : `${vfsPath}/${entry.name}`

    if (entry.isDirectory()) {
      const children = readDir(abs, childPath, dates)
      const dir: VDir = {
        kind: 'dir',
        name: entry.name,
        path: childPath,
        // Real shells report the directory inode size; a child count is more
        // useful to a visitor and nobody has ever checked.
        size: children.length,
        mtime: children.reduce<string>(
          (latest, c) => (c.mtime > latest ? c.mtime : latest),
          '1970-01-01T00:00:00Z',
        ),
        meta: {},
        children: children.sort(compareNodes),
      }
      nodes.push(dir)
      continue
    }

    if (!entry.isFile() || !entry.name.endsWith('.md')) continue

    const raw = fs.readFileSync(abs, 'utf8')
    const parsed = matter(raw)
    const relFromRepo = path.relative(process.cwd(), abs)
    const relFromContent = path.relative(CONTENT_ROOT, abs)

    const file: VFile = {
      kind: 'file',
      name: entry.name,
      path: childPath,
      slug: toSlug(relFromContent),
      ext: 'md',
      size: Buffer.byteLength(raw, 'utf8'),
      mtime: dates.get(relFromRepo) ?? fs.statSync(abs).mtime.toISOString(),
      meta: parsed.data as FileMeta,
      content: parsed.content.trim(),
    }
    nodes.push(file)
  }

  return nodes.sort(compareNodes)
}

let cached: VDir | null = null

/**
 * Builds the virtual filesystem from `content/`.
 *
 * Memoised in production, where the tree cannot change within a build or a
 * warm serverless instance. Not memoised in development: editing a markdown
 * file does not invalidate this module, so a cache here would serve stale
 * content until the dev server restarted.
 */
export function getFilesystem(): VDir {
  if (cached && process.env.NODE_ENV === 'production') return cached

  if (!fs.existsSync(CONTENT_ROOT)) {
    throw new Error(`content/ not found at ${CONTENT_ROOT}`)
  }

  const dates = gitTimestamps()
  cached = {
    kind: 'dir',
    name: '/',
    path: '/',
    size: 0,
    mtime: new Date().toISOString(),
    meta: {},
    children: readDir(CONTENT_ROOT, '/', dates),
  }
  cached.size = cached.children.length
  return cached
}

// --- Slug lookup for the SSR mirror ---------------------------------------

/**
 * Resolves a route slug to a content node.
 *
 * Files and directories both get pages: `/projects/codegraph` renders the
 * file, `/projects` renders an index of its children.
 */
export function findBySlug(slug: string[]): VNode | null {
  if (slug.length === 0) return null
  // `.md` is the terminal's filename, not a second URL for the same page.
  // The page route redirects `/about.md` to `/about` instead.
  if (slug[slug.length - 1].endsWith('.md')) return null
  const joined = slug.join('/')
  const root = getFilesystem()
  return lookup(root, `/${joined}.md`) ?? lookup(root, `/${joined}`)
}

/** Every slug that should be statically rendered, hidden entries excluded. */
export function allContentSlugs(): string[][] {
  const slugs: string[][] = []
  const walk = (dir: VDir) => {
    for (const child of dir.children) {
      if (child.name.startsWith('.')) continue
      if (isDir(child)) {
        slugs.push(child.path.slice(1).split('/'))
        walk(child)
      } else {
        slugs.push(child.slug.split('/'))
      }
    }
  }
  walk(getFilesystem())
  return slugs
}

// --- Navigation for the plain-page mode -----------------------------------

export interface NavItem {
  label: string
  href: string
}

/**
 * Header navigation for the simple site.
 *
 * Order is declared rather than derived: the VFS sorts directories before
 * files, which is right for `ls` and wrong for a nav bar. Entries are filtered
 * against the tree, so deleting a content file removes its link rather than
 * leaving a 404 behind.
 */
export function getNavigation(): NavItem[] {
  const root = getFilesystem()
  const declared: [string, string][] = [
    ['about', '/about'],
    ['experience', '/experience'],
    ['projects', '/projects'],
    ['writing', '/writing'],
    ['contact', '/contact'],
  ]

  return declared
    .filter(([label]) => {
      const slug = label
      return Boolean(lookup(root, `/${slug}.md`) ?? lookup(root, `/${slug}`))
    })
    .map(([label, href]) => ({ label, href }))
}

/** Frontmatter of `about.md`, which carries the identity block. */
export function getIdentity(): FileMeta {
  const about = lookup(getFilesystem(), '/about.md')
  return about && about.kind === 'file' ? about.meta : {}
}
