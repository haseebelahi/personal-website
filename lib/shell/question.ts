/**
 * Recognising a question typed at the shell.
 *
 * A non-technical visitor types "what does haseeb do?" rather than `cat
 * about.md`. Instead of a red "command not found", the terminal offers to send
 * it to Claude. Only inputs that clearly read as a sentence qualify — a
 * mistyped single word stays an ordinary (calm) unknown-command message.
 */

const STARTERS = new Set([
  'what',
  'whats',
  "what's",
  'who',
  'whos',
  "who's",
  'how',
  'why',
  'where',
  'when',
  'is',
  'are',
  'does',
  'do',
  'can',
  'could',
  'would',
  'should',
  'tell',
  'show',
  'explain',
  'describe',
])

/** Shell syntax means the visitor is writing a command, not a sentence. */
const SHELL_SYNTAX = /[|;&<>]/

export function looksLikeQuestion(
  input: string,
  isCommand: (name: string) => boolean,
): boolean {
  const trimmed = input.trim()
  if (trimmed === '') return false
  if (SHELL_SYNTAX.test(trimmed)) return false

  const words = trimmed.split(/\s+/)
  const first = words[0].toLowerCase().replace(/[,:;!?]+$/, '')
  if (isCommand(first)) return false

  if (trimmed.endsWith('?')) return true

  // A starter word needs a second word to read as a sentence: bare `what`
  // is more likely a typo than a question.
  if (STARTERS.has(first) && words.length >= 2) return true

  return words.length >= 4
}
