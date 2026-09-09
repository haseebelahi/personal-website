'use client'

import { createContext, useContext } from 'react'

/**
 * Lets rendered output talk back to the terminal.
 *
 * Output can contain clickable targets — a filename from `ls`, a command name
 * from `help` — and clicking one should behave exactly as typing it would.
 */
export interface TerminalActions {
  /** Runs a command as if the visitor had typed it and pressed enter. */
  run(command: string): void
  /** Puts text in the prompt without running it. */
  type(text: string): void
}

const noop: TerminalActions = { run: () => {}, type: () => {} }

export const TerminalActionsContext = createContext<TerminalActions>(noop)

export function useTerminalActions(): TerminalActions {
  return useContext(TerminalActionsContext)
}
