/**
 * Filesystem commands: ls, cd, pwd, cat, tree.
 */

import { isDir } from '../../vfs/types.ts'
import type { VDir, VNode } from '../../vfs/types.ts'
import {
  expandArgs,
  hasGlob,
  listChildren,
  lookup,
  resolvePath,
} from '../../vfs/resolve.ts'
import { has, parseFlags } from '../flags.ts'
import type { ListingEntry, OutputNode, Span } from '../output.ts'
import { fail, ok, span, textLines } from '../output.ts'
import type { Command, CommandContext } from '../registry.ts'

function toEntry(node: VNode): ListingEntry {
  return {
    name: node.name,
    path: node.path,
    kind: node.kind,
    size: node.size,
    mtime: node.mtime,
    description: typeof node.meta.description === 'string' ? node.meta.description : undefined,
  }
}

export const ls: Command = {
  name: 'ls',
  summary: 'list directory contents',
  usage: 'ls [-a] [-l] [-t] [-r] [path...]',
  details:
    'Directories are shown in blue. `-l` adds size, date, and the one-line\n' +
    'description from each file’s frontmatter. `-a` reveals hidden entries.',
  completesPaths: true,
  run(ctx: CommandContext) {
    const parsed = parseFlags(ctx.argv)
    const all = has(parsed, 'a', 'all')
    const long = has(parsed, 'l', 'long')
    const byTime = parsed.flags.has('t')
    const reverse = parsed.flags.has('r')

    const targets = parsed.positional.length > 0 ? parsed.positional : ['.']
    const output: OutputNode[] = []
    let code = 0

    // A path that resolves to a file lists just that file; a directory lists
    // its children. Multiple arguments get a header each, as in a real `ls`.
    const showHeaders = targets.length > 1

    for (const target of targets) {
      const paths = hasGlob(target)
        ? expandArgs(ctx.root, ctx.cwd, [target])
        : [resolvePath(ctx.cwd, target)]

      for (const path of paths) {
        const node = lookup(ctx.root, path)
        if (!node) {
          output.push({
            kind: 'notice',
            tone: 'error',
            text: `ls: ${target}: no such file or directory`,
          })
          code = 1
          continue
        }

        const nodes = isDir(node) ? listChildren(node, all) : [node]
        const sorted = [...nodes]
        if (byTime) sorted.sort((a, b) => b.mtime.localeCompare(a.mtime))
        if (reverse) sorted.reverse()

        if (showHeaders) {
          output.push({ kind: 'lines', lines: [[span(`${node.path}:`, 'dim')]] })
        }
        output.push({ kind: 'listing', entries: sorted.map(toEntry), long })
      }
    }

    return { output, code }
  },
}

export const pwd: Command = {
  name: 'pwd',
  summary: 'print the working directory',
  run(ctx) {
    return ok(textLines(ctx.cwd))
  },
}

export const cd: Command = {
  name: 'cd',
  summary: 'change directory',
  usage: 'cd [path | - | ~]',
  completesPaths: true,
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)
    const target = positional[0] ?? '~'

    if (target === '-') {
      const previous = ctx.env.oldpwd
      ctx.effects.setCwd(previous)
      return ok(textLines(previous, 'dim'))
    }

    const path = resolvePath(ctx.cwd, target)
    const node = lookup(ctx.root, path)
    if (!node) return fail('cd', `${target}: no such file or directory`)
    if (!isDir(node)) return fail('cd', `${target}: not a directory`)

    ctx.effects.setCwd(path)
    return { output: [], code: 0 }
  },
}

export const cat: Command = {
  name: 'cat',
  summary: 'print a file',
  usage: 'cat <path...>',
  details: 'Markdown is rendered, not dumped. Use `code` to open a file in an editor.',
  completesPaths: true,
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)

    if (positional.length === 0) {
      // With no arguments a real `cat` echoes stdin; without stdin it would
      // block forever, which is not a thing we can usefully simulate.
      if (ctx.stdin !== null) return ok(textLines(ctx.stdin))
      return fail('cat', 'no file given', 'try `cat about.md`, or `ls` to see what is here')
    }

    const output: OutputNode[] = []
    let code = 0

    for (const path of expandArgs(ctx.root, ctx.cwd, positional)) {
      const node = lookup(ctx.root, path)
      if (!node) {
        output.push({
          kind: 'notice',
          tone: 'error',
          text: `cat: ${path}: no such file or directory`,
        })
        code = 1
        continue
      }
      if (isDir(node)) {
        output.push({
          kind: 'notice',
          tone: 'error',
          text: `cat: ${node.path}: is a directory`,
          hint: `try \`ls ${node.path}\``,
        })
        code = 1
        continue
      }
      output.push({ kind: 'markdown', source: node.content, path: node.path })
    }

    return { output, code }
  },
}

const BRANCH = '├── '
const LAST_BRANCH = '└── '
const TRUNK = '│   '
const GAP = '    '

function treeLines(
  dir: VDir,
  prefix: string,
  all: boolean,
  depth: number,
  maxDepth: number,
  counts: { dirs: number; files: number },
): Span[][] {
  if (depth >= maxDepth) return []
  const children = listChildren(dir, all)
  const lines: Span[][] = []

  children.forEach((child, index) => {
    const isLast = index === children.length - 1
    const connector = isLast ? LAST_BRANCH : BRANCH
    lines.push([
      span(prefix + connector, 'faint'),
      isDir(child)
        ? { text: child.name, tone: 'dir', run: `ls ${child.path}` }
        : { text: child.name, run: `cat ${child.path}` },
    ])

    if (isDir(child)) {
      counts.dirs++
      lines.push(
        ...treeLines(child, prefix + (isLast ? GAP : TRUNK), all, depth + 1, maxDepth, counts),
      )
    } else {
      counts.files++
    }
  })

  return lines
}

export const tree: Command = {
  name: 'tree',
  summary: 'list contents recursively',
  usage: 'tree [-a] [-L depth] [path]',
  completesPaths: true,
  run(ctx) {
    const parsed = parseFlags(ctx.argv)
    const all = has(parsed, 'a', 'all')
    const depthArg = parsed.values.get('L') ?? (parsed.flags.has('L') ? parsed.positional.shift() : undefined)
    const maxDepth = depthArg ? Math.max(1, Number.parseInt(depthArg, 10) || 1) : 8

    const target = parsed.positional[0] ?? '.'
    const path = resolvePath(ctx.cwd, target)
    const node = lookup(ctx.root, path)
    if (!node) return fail('tree', `${target}: no such file or directory`)
    if (!isDir(node)) return ok(textLines(node.path))

    const counts = { dirs: 0, files: 0 }
    const body = treeLines(node, '', all, 0, maxDepth, counts)

    return ok({
      kind: 'lines',
      lines: [
        [{ text: path, tone: 'dir', run: `ls ${path}` }],
        ...body,
        [],
        [span(`${counts.dirs} directories, ${counts.files} files`, 'faint')],
      ],
    })
  },
}

/** Shared by `cat`/`code`/`nano` completion: files under the cwd. */
export function completePaths(root: VDir, cwd: string, word: string): string[] {
  const dirPart = word.includes('/') ? word.slice(0, word.lastIndexOf('/') + 1) : ''
  const basePart = word.slice(dirPart.length)
  const searchDir = lookup(root, resolvePath(cwd, dirPart || '.'))
  if (!searchDir || !isDir(searchDir)) return []

  return listChildren(searchDir, basePart.startsWith('.'))
    .filter((node) => node.name.startsWith(basePart))
    .map((node) => `${dirPart}${node.name}${isDir(node) ? '/' : ''}`)
}
