/**
 * Flag parsing shared by every command.
 *
 * Handles the conventions people actually type: bundled short flags (`-al`),
 * long flags (`--long`), `--key=value`, and `--` to stop parsing.
 */

export interface ParsedFlags {
  /** Present flag names: single letters for short, full words for long. */
  flags: Set<string>
  /** Values from `--key=value`. */
  values: Map<string, string>
  positional: string[]
}

export function parseFlags(argv: string[]): ParsedFlags {
  const flags = new Set<string>()
  const values = new Map<string, string>()
  const positional: string[] = []
  let literal = false

  for (const arg of argv) {
    if (literal) {
      positional.push(arg)
      continue
    }
    if (arg === '--') {
      literal = true
      continue
    }
    if (arg.startsWith('--') && arg.length > 2) {
      const body = arg.slice(2)
      const eq = body.indexOf('=')
      if (eq >= 0) {
        values.set(body.slice(0, eq), body.slice(eq + 1))
        flags.add(body.slice(0, eq))
      } else {
        flags.add(body)
      }
      continue
    }
    // A lone `-` is a positional argument (stdin, conventionally), and a
    // negative number is not a flag.
    if (arg.startsWith('-') && arg.length > 1 && !/^-\d/.test(arg)) {
      for (const ch of arg.slice(1)) flags.add(ch)
      continue
    }
    positional.push(arg)
  }

  return { flags, values, positional }
}

/** True if any of the given aliases was passed. */
export function has(parsed: ParsedFlags, ...names: string[]): boolean {
  return names.some((name) => parsed.flags.has(name))
}

/** First unrecognised flag, for `unknown option` errors. */
export function unknown(parsed: ParsedFlags, allowed: string[]): string | null {
  for (const flag of parsed.flags) {
    if (!allowed.includes(flag)) return flag
  }
  return null
}
