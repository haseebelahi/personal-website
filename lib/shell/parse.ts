/**
 * Command-line parser.
 *
 * Supports the subset of shell grammar a visitor will plausibly type:
 * quoting, backslash escapes, pipes, and `&&` / `||` / `;` sequencing.
 * Deliberately absent: expansion, subshells, redirection, background jobs.
 */

export type Operator = '&&' | '||' | ';'

export interface ParsedCommand {
  name: string
  /** Arguments after the command name, quotes removed. */
  argv: string[]
}

export interface ParsedJob {
  /** One or more commands joined by `|`. */
  pipeline: ParsedCommand[]
  /** How this job joins to the one before it; `null` for the first. */
  joinedBy: Operator | null
}

export type ParseResult =
  | { ok: true; jobs: ParsedJob[] }
  | { ok: false; error: string }

type Token =
  | { type: 'word'; value: string }
  | { type: 'pipe' }
  | { type: 'op'; value: Operator }

const OPERATORS: Record<string, Operator> = { '&&': '&&', '||': '||', ';': ';' }

function tokenize(input: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = []
  let word = ''
  let hasWord = false // distinguishes `""` from no word at all
  let i = 0

  const pushWord = () => {
    if (hasWord) {
      tokens.push({ type: 'word', value: word })
      word = ''
      hasWord = false
    }
  }

  while (i < input.length) {
    const ch = input[i]

    if (ch === ' ' || ch === '\t' || ch === '\n') {
      pushWord()
      i++
      continue
    }

    if (ch === '\\') {
      if (i + 1 >= input.length) return { ok: false, error: 'trailing backslash' }
      word += input[i + 1]
      hasWord = true
      i += 2
      continue
    }

    if (ch === "'" || ch === '"') {
      const quote = ch
      let j = i + 1
      let literal = ''
      while (j < input.length && input[j] !== quote) {
        // Only double quotes honour escapes, as in a real shell.
        if (quote === '"' && input[j] === '\\' && j + 1 < input.length) {
          literal += input[j + 1]
          j += 2
          continue
        }
        literal += input[j]
        j++
      }
      if (j >= input.length) {
        return { ok: false, error: `unterminated ${quote === "'" ? 'single' : 'double'} quote` }
      }
      word += literal
      hasWord = true
      i = j + 1
      continue
    }

    if (ch === '|' && input[i + 1] === '|') {
      pushWord()
      tokens.push({ type: 'op', value: '||' })
      i += 2
      continue
    }

    if (ch === '|') {
      pushWord()
      tokens.push({ type: 'pipe' })
      i++
      continue
    }

    if (ch === '&' && input[i + 1] === '&') {
      pushWord()
      tokens.push({ type: 'op', value: '&&' })
      i += 2
      continue
    }

    if (ch === '&') {
      return { ok: false, error: 'background jobs are not supported' }
    }

    if (ch === ';') {
      pushWord()
      tokens.push({ type: 'op', value: ';' })
      i++
      continue
    }

    if (ch === '>' || ch === '<') {
      return { ok: false, error: `redirection (${ch}) is not supported` }
    }

    word += ch
    hasWord = true
    i++
  }

  pushWord()
  return { ok: true, tokens }
}

export function parse(input: string): ParseResult {
  const lexed = tokenize(input)
  if (!lexed.ok) return { ok: false, error: lexed.error }

  const jobs: ParsedJob[] = []
  let pipeline: ParsedCommand[] = []
  let words: string[] = []
  let joinedBy: Operator | null = null

  const endCommand = (): string | null => {
    if (words.length === 0) return 'syntax error near unexpected token'
    pipeline.push({ name: words[0], argv: words.slice(1) })
    words = []
    return null
  }

  const endJob = (nextOperator: Operator): string | null => {
    const err = endCommand()
    if (err) return err
    jobs.push({ pipeline, joinedBy })
    pipeline = []
    joinedBy = nextOperator
    return null
  }

  for (const token of lexed.tokens) {
    if (token.type === 'word') {
      words.push(token.value)
      continue
    }
    if (token.type === 'pipe') {
      const err = endCommand()
      if (err) return { ok: false, error: 'syntax error near `|`' }
      continue
    }
    const err = endJob(token.value)
    if (err) return { ok: false, error: `syntax error near \`${token.value}\`` }
  }

  // A trailing operator with nothing after it is a no-op, not an error —
  // matches how `foo;` behaves.
  if (words.length > 0 || pipeline.length > 0) {
    const err = endCommand()
    if (err) return { ok: false, error: err }
    jobs.push({ pipeline, joinedBy })
  }

  return { ok: true, jobs }
}

export { OPERATORS }
