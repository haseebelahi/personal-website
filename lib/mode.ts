/**
 * Which face of the site a visitor sees.
 *
 * The terminal is the default and the point; `page` is the plain version for
 * anyone who does not want to type commands. The choice is remembered, so a
 * visitor who opted out once is not made to opt out again.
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

/**
 * Runs from the document head, before React hydrates.
 *
 * Lives in the root layout rather than the page because React never executes
 * a `<script>` it renders on the client — a script inside a page component
 * only fires on the server-rendered pass, which is a subtle trap.
 *
 * Guards, in order: only on `/`, only on an explicit prior choice, and never
 * when a `?c=` deep link is present, because someone shared that link to show
 * something specific. A first-time visitor and a crawler both have no stored
 * preference, so both get the terminal.
 */
export const MODE_REDIRECT_SCRIPT = `
try {
  if (
    location.pathname === '/' &&
    !location.search &&
    localStorage.getItem('${MODE_KEY}') === 'page'
  ) {
    location.replace('/home');
  }
} catch (e) {}
`
