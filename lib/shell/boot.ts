/**
 * The boot log.
 *
 * Three short `[ ok ]` lines, fast and skippable. They are rendered
 * server-side alongside the welcome card and fade in on the client, so there
 * is no layout shift and a visitor without JavaScript sees a complete page.
 * The card carries the identity and next steps; the shell no longer dumps
 * `about.md` on landing.
 */

import type { Span } from './output.ts'

export type BootStep = { type: 'log'; delay: number; spans: Span[] }

const ok = (): Span => ({ text: '  ok  ', tone: 'ok' })
const bracket = (inner: Span): Span[] => [
  { text: '[', tone: 'faint' },
  inner,
  { text: '] ', tone: 'faint' },
]

export const BOOT_SEQUENCE: BootStep[] = [
  {
    type: 'log',
    delay: 120,
    spans: [
      ...bracket(ok()),
      { text: 'haseeb.os', tone: 'accent' },
      { text: ' 1.0 — a personal site that thinks it is a shell', tone: 'faint' },
    ],
  },
  {
    type: 'log',
    delay: 180,
    spans: [...bracket(ok()), { text: 'mounted /content', tone: 'faint' }],
  },
  {
    type: 'log',
    delay: 140,
    spans: [...bracket(ok()), { text: 'started haseeb-sh', tone: 'faint' }],
  },
]

/** Total time the boot log takes to appear. */
export const BOOT_DURATION = BOOT_SEQUENCE.reduce((total, step) => total + step.delay, 0)

/** Shown instead of the full boot when arriving via a `?c=` deep link. */
export const DEEP_LINK_BANNER: Span[] = [
  { text: 'haseeb.os', tone: 'accent' },
  { text: ' 1.0 — ', tone: 'faint' },
  { text: 'help', tone: 'accent', run: 'help' },
  { text: ' lists commands.', tone: 'faint' },
]
