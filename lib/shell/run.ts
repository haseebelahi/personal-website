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
import { suggest } from './suggest.ts'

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

function notFound(name: string, registry: CommandRegistry): OutputNode {
  const hint = suggest(name, registry.names())
  return {
    // Calm amber rather than red: a guess is not a crash.
    kind: 'notice',
    tone: 'warn',
    text: `${name}: command not found`,
    hint: hint
      ? `did you mean \`${hint}\`?  ·  try \`help\``
      : 'try `help` to see what this shell knows',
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
      if (path !== cwd) {
        // `cd -` later on the same line must see the directory we just left,
        // not the one from before the line started.
        env = { ...env, oldpwd: cwd }
        cwd = path
      }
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
