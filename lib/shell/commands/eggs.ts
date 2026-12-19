/**
 * Easter eggs.
 *
 * Hidden from `help` — finding them is the point. Cheapest delight per line
 * in the project, and the things people actually screenshot.
 */

import { flattenFiles } from '../../vfs/types.ts'
import { ok, span, textLines } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command } from '../registry.ts'

export const sudo: Command = {
  name: 'sudo',
  summary: 'execute a command as another user',
  hidden: true,
  run(ctx) {
    const target = ctx.argv.join(' ')
    return {
      output: [
        {
          kind: 'notice',
          tone: 'error',
          text: `guest is not in the sudoers file. This incident has been reported.`,
          hint: target
            ? `(it has not been reported. but you cannot ${target} either.)`
            : '(it has not been reported.)',
        },
      ],
      code: 1,
    }
  },
}

export const rm: Command = {
  name: 'rm',
  summary: 'remove files',
  hidden: true,
  run(ctx) {
    const args = ctx.argv.join(' ')
    const catastrophic = /^-[rRf]{1,2}\s+\/?$|^-[rRf]{2,}\s|(^|\s)\/$/.test(args) || args === '-rf /'

    if (catastrophic) {
      // Derived from the real tree so the joke never names a file that is not
      // actually here. Hidden easter eggs stay hidden, as they do in `ls`.
      const files = flattenFiles(ctx.root).filter(
        (file) => !file.path.split('/').some((segment) => segment.startsWith('.')),
      )
      const lines: Span[][] = [
        ...files.map((file): Span[] => [span(`removing ${file.path}`, 'error')]),
        [span('removing /', 'error')],
        [],
        [{ text: 'rm: everything is gone.', tone: 'error', bold: true }],
        [],
        [span('…', 'faint')],
        [],
        [
          span('restored from ', 'faint'),
          { text: 'git', tone: 'accent' },
          span('. this filesystem is a directory of markdown in a repo —', 'faint'),
        ],
        [span('you cannot break it, and neither can I.', 'faint')],
        [],
        [span('try ', 'faint'), { text: 'ls', tone: 'accent', run: 'ls' }, span(' — still there.', 'faint')],
      ]
      return ok({ kind: 'lines', lines })
    }

    return {
      output: [
        {
          kind: 'notice',
          tone: 'warn',
          text: `rm: ${args || 'missing operand'}: read-only file system`,
          hint: 'this is someone’s CV. nice try though — see `rm -rf /`.',
        },
      ],
      code: 1,
    }
  },
}

export const vim: Command = {
  name: 'vim',
  summary: 'the other editor',
  hidden: true,
  aliases: ['vi', 'emacs'],
  run(ctx) {
    if (ctx.name === 'emacs') {
      return ok(
        textLines('emacs: not installed. this is a terminal, not an operating system.', 'dim'),
      )
    }
    return ok({
      kind: 'lines',
      lines: [
        [span('vim: not installed.', 'warn')],
        [span('  this shell ships ', 'faint'), { text: 'nano', tone: 'accent', run: 'nano about.md' }, span(', because the author is a coward.', 'faint')],
      ],
    })
  },
}

export const exitCmd: Command = {
  name: 'exit',
  summary: 'log out',
  hidden: true,
  aliases: ['logout', 'quit'],
  run() {
    return ok({
      kind: 'lines',
      lines: [
        [span('logout', 'dim')],
        [],
        [{ text: '[Process completed]', tone: 'faint' }],
        [],
        [span('…except this one runs in your browser. close the tab, or keep going.', 'faint')],
      ],
    })
  },
}

export const sl: Command = {
  name: 'sl',
  summary: 'you typed it wrong',
  hidden: true,
  run() {
    return ok({
      kind: 'art',
      tone: 'accent',
      lines: [
        '      ====        ________                ___________',
        '  _D _|  |_______/        \\__I_I_____===__|_________|',
        '   |(_)---  |   H\\________/ |   |        =|___ ___|  ',
        '   /     |  |   H  |  |     |   |         ||_| |_||  ',
        '  |      |  |   H  |__--------------------| [___] |  ',
        '  | ________|___H__/__|_____/[][]~\\_______|       |  ',
        '  |/ |   |-----------I_____I [][] []  D   |=======|__',
        '',
        '  (you meant `ls`.)',
      ],
    })
  },
}
