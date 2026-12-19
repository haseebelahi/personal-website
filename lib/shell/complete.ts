/**
 * Tab completion for a command line.
 *
 * Completion is scoped to the command currently being typed: text after the
 * last unquoted `;`, `&&`, `||` or `|` is treated as a fresh line, so `ls; ca`
 * completes `cat` and `ls && cd pro` completes `projects/`. Command names
 * complete in the first position; arguments use the command's own `complete`
 * hook when it has one, and fall back to path completion otherwise.
 */

import type { VDir } from '../vfs/types.ts'
import type { CommandRegistry } from './registry.ts'
import { completePaths } from './commands/fs.ts'

export interface CompleteRequest {
  /** Full input line. */
  input: string
  /** Cursor offset within `input`. */
  position: number
  cwd: string
  root: VDir
  registry: CommandRegistry
}

export interface CompleteResult {
  /** Start offset of the word being completed in the full input line. */
  start: number
  word: string
  candidates: string[]
}

/**
 * Index just past the last unquoted command separator before `text`.
 * Quotes and backslash escapes are honoured so `echo ";"` is not a split.
 */
function segmentStart(text: string): number {
  let quote: string | null = null
  let start = 0

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]

    if (quote) {
      if (ch === '\\' && quote === '"' && i + 1 < text.length) {
        i++
        continue
      }
      if (ch === quote) quote = null
      continue
    }

    if (ch === "'" || ch === '"') {
      quote = ch
      continue
    }
    if (ch === '\\') {
      i++
      continue
    }

    if (ch === ';') {
      start = i + 1
      continue
    }

    if (ch === '|') {
      if (text[i + 1] === '|') i++
      start = i + 1
      continue
    }

    if (ch === '&' && text[i + 1] === '&') {
      i++
      start = i + 1
    }
  }

  return start
}

export function completeAt({ input, position, cwd, root, registry }: CompleteRequest): CompleteResult {
  const before = input.slice(0, position)
  const current = before.slice(segmentStart(before))

  // The word being completed starts after the last whitespace in this segment.
  const wordStart = current.search(/\S*$/) ?? 0
  const word = current.slice(wordStart)
  const prefix = current.slice(0, wordStart).trim()
  const tokens = prefix === '' ? [] : prefix.split(/\s+/)
  const start = before.length - word.length

  if (tokens.length === 0) {
    return {
      start,
      word,
      candidates: registry
        .names()
        .filter((name) => name.length > 1 && name.startsWith(word)),
    }
  }

  const command = registry.get(tokens[0])
  if (command?.complete) {
    const index = tokens.length - 1
    const candidates = command
      .complete({ word, index, cwd, root, registry })
      .filter((candidate) => candidate.startsWith(word))
    return { start, word, candidates }
  }

  return { start, word, candidates: completePaths(root, cwd, word) }
}
