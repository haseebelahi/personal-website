/**
 * The virtual filesystem the terminal operates on.
 *
 * Built at request time from `content/` on the server (see `lib/content.ts`)
 * and serialised into the client bundle. These types are shared by both sides,
 * so keep them free of anything Node-specific.
 */

export interface FileMeta {
  title?: string
  description?: string
  /** Sort weight within a directory; lower first, unset sorts last. */
  order?: number
  tags?: string[]
  /** Experience entries. */
  role?: string
  period?: string
  /** Projects. */
  repo?: string
  status?: string
  date?: string
  [key: string]: unknown
}

export interface VFile {
  kind: 'file'
  /** Basename with extension, e.g. `about.md`. */
  name: string
  /** Absolute VFS path, e.g. `/projects/codegraph.md`. */
  path: string
  /** Route slug for the SSR mirror, e.g. `projects/codegraph`. */
  slug: string
  /** Extension without the dot. */
  ext: string
  /** Raw byte size of the source file, for `ls -l`. */
  size: number
  /** ISO timestamp — last commit that touched the file, else file mtime. */
  mtime: string
  meta: FileMeta
  /** Markdown body with frontmatter stripped. */
  content: string
}

export interface VDir {
  kind: 'dir'
  name: string
  path: string
  size: number
  mtime: string
  meta: FileMeta
  children: VNode[]
}

export type VNode = VFile | VDir

/** A directory is a node with children; narrow with this rather than `kind`. */
export function isDir(node: VNode): node is VDir {
  return node.kind === 'dir'
}

export function isFile(node: VNode): node is VFile {
  return node.kind === 'file'
}

/** Depth-first list of every file in the tree, in display order. */
export function flattenFiles(node: VNode): VFile[] {
  if (isFile(node)) return [node]
  return node.children.flatMap(flattenFiles)
}
