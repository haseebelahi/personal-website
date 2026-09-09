/**
 * `theme` — switches palette.
 *
 * Cheap because every colour in the app is a CSS custom property; this only
 * flips one attribute on <html>. It also doubles as proof the shell is real.
 */

import { parseFlags } from '../flags.ts'
import { fail, ok, span } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command, ThemeName } from '../registry.ts'

const THEMES: Record<ThemeName, string> = {
  dark: 'near-black, warm off-white, amber accent — the default',
  light: 'off-white and ink, for reading in daylight',
  retro: 'green phosphor, for people who miss CRTs',
}

function isTheme(value: string): value is ThemeName {
  return value in THEMES
}

export const theme: Command = {
  name: 'theme',
  summary: 'change the colour scheme',
  usage: 'theme [dark | light | retro]',
  complete: () => Object.keys(THEMES),
  run(ctx) {
    const { positional } = parseFlags(ctx.argv)
    const requested = positional[0]

    if (!requested) {
      const lines: Span[][] = [
        [span('current: ', 'faint'), { text: ctx.env.theme, tone: 'accent', bold: true }],
        [],
        ...Object.entries(THEMES).map(([name, description]): Span[] => [
          span('  '),
          { text: name.padEnd(8), run: `theme ${name}` },
          span(description, 'dim'),
        ]),
      ]
      return ok({ kind: 'lines', lines })
    }

    if (!isTheme(requested)) {
      return fail('theme', `unknown theme: ${requested}`, `try one of: ${Object.keys(THEMES).join(', ')}`)
    }

    ctx.effects.setTheme(requested)
    return ok({
      kind: 'lines',
      lines: [[span('theme → ', 'faint'), { text: requested, tone: 'accent' }]],
    })
  },
}
