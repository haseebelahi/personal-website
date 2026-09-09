/**
 * Executes a command line.
 *
 * Owns pipeline plumbing and `&& || ;` short-circuiting. Only the last
 * command in a pipeline is displayed; earlier output is piped onward, except
 * when a command fails, in which case its message is surfaced too — the
 * closest thing we have to stderr.
 */

import type { VDir } from '../vfs/types.ts'
import type { OutputNode } from './output.ts'
import { toText } from './output.ts'
import { parse } from './parse.ts'
import type {
  CommandRegistry,
  ShellEffects,
  ShellEnv,
} from './registry.ts'

export interface RunOptions {
  input: string
  cwd: string
  root: VDir
  env: ShellEnv
  effects: ShellEffects
  registry: CommandRegistry
}

export interface RunResult {
  output: OutputNode[]
  code: number
  /** Working directory after the line ran. */
  cwd: string
}

/**
 * Optimal string alignment distance — Levenshtein plus adjacent transposition.
 *
 * Transposition has to count as one edit, not two: `sl` for `ls` and `cta` for
 * `cat` are the typos people actually make, and plain Levenshtein scores them
 * far enough away to lose to unrelated commands.
 */
function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99

  const rows: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0),
  )
  for (let i = 0; i <= a.length; i++) rows[i][0] = i
  for (let j = 0; j <= b.length; j++) rows[0][j] = j

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      rows[i][j] = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      )
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        rows[i][j] = Math.min(rows[i][j], rows[i - 2][j - 2] + 1)
      }
    }
  }
  return rows[a.length][b.length]
}

function suggest(name: string, registry: CommandRegistry): string | null {
  let best: string | null = null
  let bestScore = 3 // require a close match; a bad suggestion is worse than none
  for (const candidate of registry.names()) {
    // Single-character aliases sit within edit distance of everything.
    if (candidate.length < 2) continue
    const score = distance(name, candidate)
    if (score < bestScore) {
      bestScore = score
      best = candidate
    }
  }
  return best
}

function notFound(name: string, registry: CommandRegistry): OutputNode {
  const hint = suggest(name, registry)
  return {
    kind: 'notice',
    tone: 'error',
    text: `${name}: command not found`,
    hint: hint
      ? `did you mean \`${hint}\`?  ·  \`help\` lists everything`
      : 'run `help` to see what this shell knows',
  }
}

export async function runLine(options: RunOptions): Promise<RunResult> {
  const { input, root, registry } = options
  let cwd = options.cwd
  let env = options.env

  const parsed = parse(input)
  if (!parsed.ok) {
    return {
      output: [{ kind: 'notice', tone: 'error', text: `sh: ${parsed.error}` }],
      code: 2,
      cwd,
    }
  }

  // Commands change the working directory through effects, but a later command
  // on the same line must see the change immediately — React state will not
  // have flushed yet. So track it here and forward to the real effect.
  const effects: ShellEffects = {
    ...options.effects,
    setCwd(path: string) {
      cwd = path
      options.effects.setCwd(path)
    },
    setTheme(theme) {
      // `theme retro && neofetch` should report retro, not the theme that was
      // current when the line started.
      env = { ...env, theme }
      options.effects.setTheme(theme)
    },
  }

  const output: OutputNode[] = []
  let code = 0

  for (const job of parsed.jobs) {
    if (job.joinedBy === '&&' && code !== 0) continue
    if (job.joinedBy === '||' && code === 0) continue

    let stdin: string | null = null
    let jobOutput: OutputNode[] = []
    let jobCode = 0

    for (let i = 0; i < job.pipeline.length; i++) {
      const step = job.pipeline[i]
      const isLast = i === job.pipeline.length - 1
      const command = registry.get(step.name)

      if (!command) {
        jobOutput = [notFound(step.name, registry)]
        jobCode = 127
        break
      }

      const result = await command.run({
        name: step.name,
        argv: step.argv,
        cwd,
        root,
        stdin,
        env,
        effects,
        registry,
      })

      jobCode = result.code
      if (isLast) {
        jobOutput = result.output
      } else if (result.code !== 0) {
        // Surface a mid-pipeline failure instead of swallowing it, then stop:
        // downstream commands have nothing meaningful to read.
        jobOutput = result.output
        break
      } else {
        stdin = toText(result.output)
      }
    }

    output.push(...jobOutput)
    code = jobCode
  }

  return { output, code, cwd }
}
