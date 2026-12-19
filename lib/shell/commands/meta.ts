/**
 * Commands about the shell itself: help, history, clear, whoami, open.
 */

import { isDir } from '../../vfs/types.ts'
import { lookup, resolvePath } from '../../vfs/resolve.ts'
import { parseFlags } from '../flags.ts'
import { empty, fail, ok, span, textLines } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command } from '../registry.ts'

export const help: Command = {
  name: 'help',
  summary: 'list commands, or explain one',
  usage: 'help [command]',
  aliases: ['?'],
  complete: (ctx) =>
    ctx.index === 0
      ? ctx.registry.names().filter((name) => name.length > 1)
      : [],
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)

    if (positional.length > 0) {
      const name = positional[0]
      const command = ctx.registry.get(name)
      if (!command) return fail('help', `no such command: ${name}`)

      const lines: Span[][] = [
        [{ text: command.name, bold: true }, span('  —  ', 'faint'), span(command.summary, 'dim')],
      ]
      if (command.usage) {
        lines.push([], [span('usage: ', 'faint'), span(command.usage, 'accent')])
      }
      if (command.aliases?.length) {
        lines.push([span('alias: ', 'faint'), span(command.aliases.join(', '))])
      }
      if (command.details) {
        lines.push([], ...command.details.split('\n').map((line) => [span(line, 'dim')]))
      }
      return ok({ kind: 'lines', lines })
    }

    const lines: Span[][] = []

    const section = (title: string, names: string[], notes?: Record<string, string>) => {
      const present = names.filter((name) => ctx.registry.get(name))
      if (present.length === 0) return
      if (lines.length > 0) lines.push([])
      lines.push([{ text: title, tone: 'accent', bold: true }])
      // One button column width per section, so the section reads as a table
      // rather than a ragged list.
      const width = Math.max(...present.map((name) => name.length))
      for (const name of present) {
        const command = ctx.registry.get(name)!
        lines.push([
          span('  '),
          // Non-breaking spaces keep the column width inside the button,
          // where ordinary trailing spaces would collapse.
          { text: name.padEnd(width, '\u00a0'), run: name },
          // A real 2ch gap between the button column and its description.
          span('  '),
          span(command.summary, 'dim'),
          ...(notes?.[name] ? [span(`  ${notes[name]}`, 'faint')] : []),
        ])
      }
    }

    section('Start here', ['about', 'projects', 'experience', 'resume', 'contact', 'claude', 'codex'], {
      codex: 'same as claude, different badge',
    })
    section('Explore', ['ls', 'cd', 'cat', 'tree', 'open', 'code', 'nano'])
    section('Unix-y', ['grep', 'head', 'tail', 'wc', 'echo', 'pwd', 'history', 'clear'])
    section('Fun', ['neofetch', 'theme', 'gui', 'whoami'])

    lines.push(
      [],
      [span('  there are a few easter eggs, too.', 'faint')],
      [],
      [span('  Pipes, ', 'faint'), span('&&', 'accent'), span(' and quoting work. ', 'faint')],
      [span('  Tab completes, ', 'faint'), span('↑', 'accent'), span('/', 'faint'), span('↓', 'accent'), span(' walks history, ', 'faint'), span('^L', 'accent'), span(' clears.', 'faint')],
      [span('  help <command> explains one in detail.', 'faint')],
    )

    return ok({ kind: 'lines', lines })
  },
}

export const clear: Command = {
  name: 'clear',
  summary: 'clear the screen',
  run(ctx) {
    ctx.effects.clearScreen()
    return empty()
  },
}

export const history: Command = {
  name: 'history',
  summary: 'show commands run this session',
  run(ctx) {
    if (ctx.env.history.length === 0) {
      return ok(textLines('no history yet', 'faint'))
    }
    const width = String(ctx.env.history.length).length
    return ok({
      kind: 'lines',
      lines: ctx.env.history.map((entry, index) => [
        span(`${String(index + 1).padStart(width)}  `, 'faint'),
        { text: entry, run: entry },
      ]),
    })
  },
}

export const whoami: Command = {
  name: 'whoami',
  summary: 'who is at the keyboard, and whose site this is',
  run(ctx) {
    const about = lookup(ctx.root, '/about.md')
    const description =
      about && about.kind === 'file' && typeof about.meta.description === 'string'
        ? about.meta.description
        : 'engineer'

    return ok({
      kind: 'lines',
      lines: [
        [span('guest', 'accent'), span('  —  you. Read anything; nothing you type is saved.', 'dim')],
        [span('haseeb', 'accent'), span(`  —  ${description}`, 'dim')],
        [],
        [span('`cat about.md` for the long version, `claude` to ask questions.', 'faint')],
      ],
    })
  },
}

export const open: Command = {
  name: 'open',
  summary: 'open a file’s page, or a URL, in a new tab',
  usage: 'open <path | url>',
  details:
    'Every content file also exists as a plain web page — `open` is how you get\n' +
    'to one, for sharing or printing.',
  completesPaths: true,
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)
    const target = positional[0]
    if (!target) return fail('open', 'nothing to open', 'usage: open <path | url>')

    if (/^https?:\/\//.test(target)) {
      ctx.effects.openUrl(target)
      return ok(textLines(`opening ${target}`, 'faint'))
    }

    const node = lookup(ctx.root, resolvePath(ctx.cwd, target))
    if (!node) return fail('open', `${target}: no such file or directory`)
    if (isDir(node)) return fail('open', `${target}: is a directory`, `try \`ls ${node.path}\``)

    const url = `/${node.slug}`
    ctx.effects.openUrl(url)
    return ok({
      kind: 'lines',
      lines: [[span('opening ', 'faint'), { text: url, href: url }]],
    })
  },
}
