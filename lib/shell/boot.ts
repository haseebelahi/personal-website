/**
 * The boot sequence.
 *
 * A visitor who lands on a blinking cursor and does not know `ls` leaves. So
 * the terminal demonstrates itself: a short boot log, then it runs `ls` and
 * `cat about.md` on its own, ending at a live prompt with a hint. Any keypress
 * skips straight to the end.
 */

import type { Span } from './output.ts'

export type BootStep =
  /** Printed directly, with `delay` ms before it appears. */
  | { type: 'log'; delay: number; spans: Span[] }
  /** Executed by the real shell, so the output is genuine. */
  | { type: 'command'; delay: number; input: string }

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
    spans: [...bracket(ok()), { text: 'mounted /content (7 files)', tone: 'faint' }],
  },
  {
    type: 'log',
    delay: 140,
    spans: [...bracket(ok()), { text: 'started haseeb-sh', tone: 'faint' }],
  },
  { type: 'command', delay: 320, input: 'ls' },
  { type: 'command', delay: 420, input: 'cat about.md' },
  {
    type: 'log',
    delay: 260,
    spans: [
      { text: 'try: ', tone: 'faint' },
      { text: 'help', tone: 'accent', run: 'help' },
      { text: ' · ', tone: 'faint' },
      { text: 'ls projects', tone: 'accent', run: 'ls projects' },
      { text: ' · ', tone: 'faint' },
      { text: 'neofetch', tone: 'accent', run: 'neofetch' },
      { text: ' · ', tone: 'faint' },
      { text: 'claude', tone: 'accent', run: 'claude' },
      { text: '  — or just start typing.', tone: 'faint' },
    ],
  },
]

/** Shown instead of the full boot when arriving via a `?c=` deep link. */
export const DEEP_LINK_BANNER: Span[] = [
  { text: 'haseeb.os', tone: 'accent' },
  { text: ' 1.0 — ', tone: 'faint' },
  { text: 'help', tone: 'accent', run: 'help' },
  { text: ' lists commands.', tone: 'faint' },
]
