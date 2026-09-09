/**
 * Path resolution and globbing over the virtual filesystem.
 *
 * Pure functions over the serialised tree — no I/O, so this runs identically
 * on the server and in the browser.
 */

import type { VDir, VNode } from './types.ts'
import { isDir } from './types.ts'

export const HOME = '/'

/** Collapses `.`, `..`, and duplicate slashes. `..` above root clamps to root. */
export function normalizePath(input: string): string {
  const segments: string[] = []
  for (const segment of input.split('/')) {
    if (segment === '' || segment === '.') continue
    if (segment === '..') {
      segments.pop()
      continue
    }
    segments.push(segment)
  }
  return '/' + segments.join('/')
}

/**
 * Resolves a user-supplied path against the current directory.
 * `~` is the filesystem root, since a visitor is always "home".
 */
export function resolvePath(cwd: string, input: string): string {
  const trimmed = input.trim()
  if (trimmed === '' || trimmed === '~') return HOME
  if (trimmed === '-') return cwd // `cd -` is handled by the caller

  let target = trimmed
  if (target.startsWith('~/')) target = target.slice(1)
  const absolute = target.startsWith('/') ? target : `${cwd}/${target}`
  return normalizePath(absolute)
}

export function basename(absPath: string): string {
  if (absPath === '/') return '/'
  const parts = absPath.split('/')
  return parts[parts.length - 1]
}

export function dirname(absPath: string): string {
  if (absPath === '/') return '/'
  const parts = absPath.split('/').slice(0, -1)
  return parts.length <= 1 ? '/' : parts.join('/')
}

/** Returns the node at an absolute path, or `null` if nothing is there. */
export function lookup(root: VDir, absPath: string): VNode | null {
  const path = normalizePath(absPath)
  if (path === '/') return root

  let current: VNode = root
  for (const segment of path.split('/').slice(1)) {
    if (!isDir(current)) return null
    // Annotated because `current` is reassigned from a value derived from
    // itself, which TypeScript cannot infer through.
    const next: VNode | undefined = current.children.find(
      (child) => child.name === segment,
    )
    if (!next) return null
    current = next
  }
  return current
}

export function isHidden(name: string): boolean {
  return name.startsWith('.')
}

/** Children of a directory, hidden entries omitted unless `all`. */
export function listChildren(dir: VDir, all = false): VNode[] {
  return all ? dir.children : dir.children.filter((child) => !isHidden(child.name))
}

export function hasGlob(pattern: string): boolean {
  return /[*?]/.test(pattern)
}

function segmentToRegExp(segment: string): RegExp {
  let source = ''
  for (const ch of segment) {
    if (ch === '*') source += '[^/]*'
    else if (ch === '?') source += '[^/]'
    else source += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${source}$`)
}

/**
 * Expands a glob pattern to matching absolute paths.
 *
 * `*` and `?` match within a single segment. As in a real shell, a pattern
 * segment that does not itself begin with `.` will not match hidden entries —
 * so `ls *` keeps `.secrets` out of the way while `ls .*` finds it.
 */
export function expandGlob(root: VDir, cwd: string, pattern: string): string[] {
  const absolute = resolvePath(cwd, pattern)
  const segments = absolute.split('/').slice(1)

  let frontier: VNode[] = [root]
  for (const segment of segments) {
    const literal = !hasGlob(segment)
    const matcher = literal ? null : segmentToRegExp(segment)
    const next: VNode[] = []

    for (const node of frontier) {
      if (!isDir(node)) continue
      for (const child of node.children) {
        if (literal) {
          if (child.name === segment) next.push(child)
          continue
        }
        if (isHidden(child.name) && !segment.startsWith('.')) continue
        if (matcher!.test(child.name)) next.push(child)
      }
    }
    frontier = next
    if (frontier.length === 0) return []
  }

  return frontier.map((node) => node.path).sort()
}

/**
 * Resolves an argument list to concrete paths, expanding any globs.
 * Non-matching globs are returned verbatim so the caller can report
 * `no such file or directory` against what the user actually typed.
 */
export function expandArgs(root: VDir, cwd: string, args: string[]): string[] {
  return args.flatMap((arg) => {
    if (!hasGlob(arg)) return [resolvePath(cwd, arg)]
    const matches = expandGlob(root, cwd, arg)
    return matches.length > 0 ? matches : [resolvePath(cwd, arg)]
  })
}
