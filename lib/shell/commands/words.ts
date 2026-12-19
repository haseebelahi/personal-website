/**
 * Word commands: the friendly vocabulary for visitors who do not think in
 * shell. `about`, `projects`, `experience`, `contact` — each a thin wrapper
 * over the same content the filesystem holds.
 */

import { isDir, isFile } from '../../vfs/types.ts'
import type { VDir, VFile } from '../../vfs/types.ts'
import { lookup } from '../../vfs/resolve.ts'
import { parseFlags } from '../flags.ts'
import { fail, ok, span } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command, CommandContext } from '../registry.ts'

function findFile(ctx: CommandContext, path: string): VFile | 'missing' | 'dir' {
  const node = lookup(ctx.root, path)
  if (!node) return 'missing'
  if (!isFile(node)) return 'dir'
  return node
}

function readPage(name: string, path: string): Command {
  return {
    name,
    summary: `read ${path.slice(1)}`,
    run(ctx) {
      const args = parseFlags(ctx.argv).positional
      if (args.length > 0) {
        return fail(name, `unexpected argument: ${args[0]}`, `usage: ${name}`)
      }
      const node = findFile(ctx, path)
      if (node === 'missing') return fail(name, `${path}: no such file or directory`)
      if (node === 'dir') return fail(name, `${path}: is a directory`)
      return ok({ kind: 'markdown', source: node.content, path: node.path })
    },
  }
}

/** One line per entry: clickable name/title, then whatever description exists. */
function digestLines(
  dir: VDir,
  label: (entry: VFile) => string,
  prefix: (entry: VFile) => string,
): Span[][] {
  const files = dir.children.filter(isFile)
  const labels = files.map((entry) => label(entry))
  const width = Math.max(0, ...labels.map((value) => value.length))

  return files.map((entry, index) => {
    const line: Span[] = [
      span('  '),
      { text: labels[index].padEnd(width), tone: 'accent', run: `cat ${entry.path}` },
      span('  '),
    ]
    const extra = prefix(entry)
    if (extra) line.push(span(`${extra}  `, 'faint'))
    line.push(
      span(
        typeof entry.meta.description === 'string' ? entry.meta.description : '',
        'dim',
      ),
    )
    return line
  })
}

function digest(
  name: string,
  dirPath: string,
  label: (entry: VFile) => string,
  prefix: (entry: VFile) => string,
  footer: string,
): Command {
  return {
    name,
    summary: `list ${dirPath.slice(1)} with one-line descriptions`,
    run(ctx) {
      const node = lookup(ctx.root, dirPath)
      if (!node) return fail(name, `${dirPath}: no such file or directory`)
      if (!isDir(node)) return fail(name, `${dirPath}: not a directory`)

      const lines = digestLines(node, label, prefix)
      if (lines.length === 0) {
        return ok({ kind: 'lines', lines: [[span('(nothing here)', 'faint')]] })
      }
      return ok({
        kind: 'lines',
        lines: [
          ...lines,
          [],
          [span(footer, 'faint')],
        ],
      })
    },
  }
}

export const about = readPage('about', '/about.md')
export const contact = readPage('contact', '/contact.md')

export const projects: Command = digest(
  'projects',
  '/projects',
  (entry) => entry.name.replace(/\.md$/, ''),
  () => '',
  'cat projects/<name> for the full write-up — or type claude to ask about one.',
)

export const experience: Command = digest(
  'experience',
  '/experience',
  (entry) =>
    typeof entry.meta.title === 'string' ? entry.meta.title : entry.name.replace(/\.md$/, ''),
  (entry) => (typeof entry.meta.period === 'string' ? entry.meta.period : ''),
  'cat experience/<name> for detail — or type resume for the whole CV.',
)
