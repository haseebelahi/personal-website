/**
 * The active palette, shared between the pre-paint bootstrap in
 * `app/layout.tsx` and the terminal's theme button / `theme` command.
 *
 * Stored in localStorage under the same key the bootstrap reads. The terminal
 * observes it through `useSyncExternalStore` so the server renders the default
 * palette, hydration matches, and the client switches to the stored one right
 * after — without an effect that could clobber the stored value.
 */

import { useSyncExternalStore } from 'react'

import type { ThemeName } from './shell/registry'

export const THEMES: ThemeName[] = ['dark', 'light', 'retro']

const KEY = 'haseeb:theme'
const EVENT = 'haseeb:theme-change'

function isTheme(value: unknown): value is ThemeName {
  return typeof value === 'string' && (THEMES as string[]).includes(value)
}

function readTheme(): ThemeName {
  try {
    const stored = localStorage.getItem(KEY)
    if (isTheme(stored)) return stored
  } catch {
    // Private browsing; fall back to whatever the bootstrap applied.
  }
  const applied = document.documentElement.dataset.theme
  return isTheme(applied) ? applied : 'dark'
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('storage', onChange)
  }
}

export function nextTheme(theme: ThemeName): ThemeName {
  return THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length]
}

export function writeTheme(theme: ThemeName): void {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem(KEY, theme)
  } catch {
    // Private browsing; the theme simply will not persist.
  }
  window.dispatchEvent(new Event(EVENT))
}

export function useTheme(): ThemeName {
  return useSyncExternalStore(subscribe, readTheme, () => 'dark')
}
