/**
 * GUI apps: `code` and `nano`.
 *
 * Both refuse to open below a minimum width. The refusal is written as an
 * in-fiction error rather than a "not supported on mobile" apology — a
 * terminal that tells you the display is too small is behaving correctly,
 * and it points at the command that does work.
 */

import { isDir } from '../../vfs/types.ts'
import { lookup, resolvePath } from '../../vfs/resolve.ts'
import { parseFlags } from '../flags.ts'
import { fail, ok, span } from '../output.ts'
import type { Command, CommandContext } from '../registry.ts'

function resolveTarget(ctx: CommandContext, target: string | undefined) {
  if (!target) {
    return { error: fail(ctx.name, 'no file given', `usage: ${ctx.name} <path>`) }
  }

  const path = resolvePath(ctx.cwd, target)
  const node = lookup(ctx.root, path)
  if (!node) return { error: fail(ctx.name, `${target}: no such file or directory`) }
  if (isDir(node)) {
    return {
      error: fail(ctx.name, `${target}: is a directory`, `try \`ls ${node.path}\``),
    }
  }
  return { node }
}

/** Nano is a text pane, so it needs much less room than the editor window. */
const NANO_MIN_WIDTH = 420

function tooSmall(ctx: CommandContext, target: string, minimum: number) {
  return {
    output: [
      {
        kind: 'notice' as const,
        tone: 'error' as const,
        text: `${ctx.name}: display too small (${ctx.env.viewportWidth}px)`,
        hint: `minimum ${minimum}px required — try \`cat ${target}\` instead`,
      },
    ],
    code: 1,
  }
}

export const code: Command = {
  name: 'code',
  summary: 'open a file in the editor',
  usage: 'code <path>',
  details:
    'Opens the file in a Preview tab with a Source tab for the editor and\n' +
    'a ☰ explorer. Edits are real but never saved — reloading restores the file.',
  aliases: ['vscode'],
  completesPaths: true,
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)
    const resolved = resolveTarget(ctx, positional[0])
    if (resolved.error) return resolved.error
    if (ctx.env.viewportWidth < ctx.env.guiMinWidth) {
      return tooSmall(ctx, positional[0], ctx.env.guiMinWidth)
    }

    ctx.effects.openWindow({
      app: 'code',
      path: resolved.node.path,
      placement: 'dock-right',
    })
    return ok({
      kind: 'lines',
      lines: [[span('opening ', 'faint'), span(resolved.node.path), span(' in code…', 'faint')]],
    })
  },
}

export const nano: Command = {
  name: 'nano',
  summary: 'edit a file in the terminal',
  usage: 'nano <path>',
  details: 'A terminal editor, as opposed to `code`. `^X` leaves.',
  aliases: ['edit'],
  completesPaths: true,
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)
    const resolved = resolveTarget(ctx, positional[0])
    if (resolved.error) return resolved.error

    if (ctx.env.viewportWidth < NANO_MIN_WIDTH) {
      return tooSmall(ctx, positional[0], NANO_MIN_WIDTH)
    }

    ctx.effects.openWindow({ app: 'nano', path: resolved.node.path })
    return { output: [], code: 0 }
  },
}
