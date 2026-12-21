'use client'

import { track } from '@vercel/analytics'

/**
 * Command telemetry.
 *
 * Records the command *name* and whether it resolved — never the arguments,
 * and never anything a visitor typed into a chat. The useful signal is which
 * commands people reach for and which ones they expect to exist but don't;
 * the full line they typed is neither needed nor ours to collect.
 */
export function trackCommand(input: string, found: boolean): void {
  const name = input.trim().split(/[\s|;&]+/)[0]
  if (!name) return

  track('command', {
    // An unknown name is the interesting case, but it is still visitor input,
    // so only record it when it is short enough to be a plausible command.
    command: found ? name : name.length <= 24 ? `unknown:${name}` : 'unknown',
    found,
  })
}

/** Records that an assistant conversation started, and which skin. */
export function trackChatStart(agent: string): void {
  track('chat_start', { agent })
}

/** Records a theme change: which theme was selected, and where. */
export function trackThemeToggle(to: string, surface: 'site' | 'terminal'): void {
  track('theme_toggle', { to, surface })
}
