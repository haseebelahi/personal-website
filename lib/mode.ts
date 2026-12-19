/**
 * Which face of the site a visitor last used.
 *
 * The routes no longer branch on this: `/` is always the plain site and
 * `/terminal` is always the shell. The stored value is kept only as a hint —
 * a stored mode counts as "has tried the terminal" (so the nudge dot stays
 * off for people who arrived from the shell), and the one-time hint stays
 * quiet for visitors who explicitly chose the plain site from the terminal.
 */

export type SiteMode = 'terminal' | 'page'

export const MODE_KEY = 'haseeb:mode'

export function readMode(): SiteMode | null {
  try {
    const value = localStorage.getItem(MODE_KEY)
    return value === 'page' || value === 'terminal' ? value : null
  } catch {
    // Private browsing; the preference just will not persist.
    return null
  }
}

export function writeMode(mode: SiteMode): void {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // Nothing to do — the navigation still happens, it just is not sticky.
  }
}
