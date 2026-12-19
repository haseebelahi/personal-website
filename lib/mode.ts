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
 * Guards, in order: only on `/`, never when a `?c=` deep link is present
 * (someone shared that link to show something specific), then:
 *  - an explicit `page` preference always redirects;
 *  - an explicit `terminal` preference always stays;
 *  - no preference at all on a narrow (phone) viewport redirects to the plain
 *    site without storing anything, so rotating or opening on desktop later
 *    still gets the terminal.
 * Crawlers have no stored preference and a desktop viewport, so they get the
 * server-rendered terminal with the welcome card.
 */
export const MODE_REDIRECT_SCRIPT = `
try {
  if (location.pathname === '/' && !new URLSearchParams(location.search).has('c')) {
    var mode = null;
    try { mode = localStorage.getItem('${MODE_KEY}'); } catch (e) {}
    var narrow = window.matchMedia && window.matchMedia('(max-width: 700px)').matches;
    if (mode === 'page' || (mode !== 'terminal' && narrow)) {
      location.replace('/home');
    }
  }
} catch (e) {}
`
