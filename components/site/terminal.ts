import { readMode, writeMode } from '@/lib/mode'

/**
 * Shared state for the plain site's "this site is also a terminal" hint.
 *
 * Kept here rather than in `lib/mode.ts` so the mode module stays the single
 * owner of the mode preference; every client entry point into the terminal
 * (header switch, teaser card, popover, "open in terminal" links) goes
 * through `enterTerminal`.
 */

export const HINT_KEY = 'haseeb:terminal-hint'
export const TRIED_KEY = 'haseeb:terminal-tried'
export const TRIED_EVENT = 'haseeb:terminal-tried-change'

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

/** Whether the one-time hint has already been shown to this visitor. */
export function hasSeenTerminalHint(): boolean {
  return read(HINT_KEY) !== null
}

export function markTerminalHintSeen(): void {
  try {
    localStorage.setItem(HINT_KEY, 'seen')
  } catch {
    // Private browsing: the hint may show again next time; acceptable.
  }
}

/**
 * Whether the visitor has opened the terminal at least once.
 *
 * A stored mode also counts: arriving on the plain site from the terminal (the
 * `gui` command or "view as page") leaves `haseeb:mode=page` without the tried
 * flag, and those visitors have plainly already seen the shell. Visitors
 * auto-redirected by the mobile default have no stored mode, so they still
 * get the nudge.
 */
export function hasTriedTerminal(): boolean {
  return read(TRIED_KEY) !== null || readMode() !== null
}

export function markTerminalTried(): void {
  try {
    localStorage.setItem(TRIED_KEY, '1')
  } catch {
    // Nothing to persist; still notify the current page.
  }
  window.dispatchEvent(new Event(TRIED_EVENT))
}

/**
 * Remembers the terminal choice and marks it as tried. Callers navigate to `/`
 * themselves (the teaser/popover use `router.push`, links already point at `/`).
 */
export function enterTerminal(): void {
  writeMode('terminal')
  markTerminalTried()
}
