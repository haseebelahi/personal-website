/**
 * `gui` — leave the shell for the plain version of the site.
 *
 * The terminal is the default because the novelty is the point, but a visitor
 * who does not want to type commands needs a way out that does not involve
 * guessing. This is that way out, and the title bar carries the same switch
 * for anyone who would never think to type it.
 */

import { ok, span } from '../output.ts'
import type { Command } from '../registry.ts'

export const gui: Command = {
  name: 'gui',
  summary: 'switch to the plain version of this site',
  usage: 'gui',
  aliases: ['web', 'simple'],
  details:
    'Opens the same content as ordinary web pages, and remembers the choice.\n' +
    'Every command here has a page behind it — `open <file>` jumps straight to one.',
  run(ctx) {
    ctx.effects.leaveTerminal()
    return ok({
      kind: 'lines',
      lines: [
        [span('switching to the plain site…', 'faint')],
        [
          span('this choice is remembered — the ', 'faint'),
          { text: '❯ terminal', tone: 'accent' },
          span(' button brings you back.', 'faint'),
        ],
      ],
    })
  },
}
