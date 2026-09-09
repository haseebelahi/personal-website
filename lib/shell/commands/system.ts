/**
 * Commands that describe the machine: neofetch.
 */

import { flattenFiles, isDir } from '../../vfs/types.ts'
import type { VDir, VFile } from '../../vfs/types.ts'
import { lookup } from '../../vfs/resolve.ts'
import { ok, span } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command, CommandContext } from '../registry.ts'

/**
 * Placeholder monogram. Replace with a real ASCII portrait — see SPEC.md O6.
 *
 * Deliberately pure ASCII: box-drawing and block glyphs are not in the mono
 * font and get substituted at other advance widths, which visibly warps art
 * that assumes a uniform grid.
 */
const LOGO = [
  ".-----------------.",
  "|  _   _          |",
  "| | | | |         |",
  "| | |_| |         |",
  "| |  _  |         |",
  "| |_| |_|         |",
  "|                 |",
  "|  haseeb@web >_  |",
  "'-----------------'",
]


function countTree(root: VDir): { files: number; dirs: number } {
  let dirs = 0
  const walk = (node: VDir) => {
    for (const child of node.children) {
      if (isDir(child)) {
        dirs++
        walk(child)
      }
    }
  }
  walk(root)
  return { files: flattenFiles(root).length, dirs }
}

/** `4m 12s`, or `1h 4m` once it gets silly. */
function formatUptime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  if (hours > 0) return `${hours}h ${minutes % 60}m`
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`
  return `${seconds}s`
}

function identity(root: VDir): VFile['meta'] {
  const about = lookup(root, '/about.md')
  return about && about.kind === 'file' ? about.meta : {}
}

export const neofetch: Command = {
  name: 'neofetch',
  summary: 'system and human information',
  aliases: ['fetch'],
  run(ctx: CommandContext) {
    const meta = identity(ctx.root)
    const counts = countTree(ctx.root)
    const stack = Array.isArray(meta.stack) ? meta.stack.join(' · ') : '—'

    const rows: [string, string][] = [
      ['Role', typeof meta.role === 'string' ? meta.role : '—'],
      ['Location', typeof meta.location === 'string' ? meta.location : '—'],
      ['Stack', stack],
      ['', ''],
      ['OS', 'haseeb.os 1.0 (browser)'],
      ['Shell', 'haseeb-sh 1.0'],
      ['Theme', ctx.env.theme],
      ['Resolution', `${ctx.env.viewportWidth}px`],
      ['Content', `${counts.files} files in ${counts.dirs} directories`],
      ['Uptime', formatUptime(Date.now() - ctx.env.startedAt)],
    ]

    const header: Span[] = [
      { text: 'haseeb', tone: 'accent', bold: true },
      span('@', 'faint'),
      { text: 'web', tone: 'dim' },
    ]

    const right: Span[][] = [
      header,
      [span('─'.repeat(24), 'faint')],
      ...rows.map((entry): Span[] =>
        entry[0] === '' ? [] : [span(`${entry[0].padEnd(11)}`, 'dim'), span(entry[1])],
      ),
      [],
      // neofetch's colour swatch, doubling as a legible theme preview.
      [
        { text: '███', tone: 'accent' },
        { text: '███', tone: 'dir' },
        { text: '███', tone: 'ok' },
        { text: '███', tone: 'warn' },
        { text: '███', tone: 'error' },
        { text: '███', tone: 'tag' },
        { text: '███', tone: 'faint' },
      ],
    ]

    return ok({ kind: 'split', left: LOGO, right, leftTone: 'accent' })
  },
}
