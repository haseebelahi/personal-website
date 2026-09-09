/**
 * Text utilities. These exist so pipes are real: `cat projects/*.md | grep -i rust`
 * has to work, or the shell reads as a mock.
 *
 * Each reads stdin when present and falls back to reading files, matching the
 * usual convention.
 */

import { isDir } from '../../vfs/types.ts'
import { expandArgs, lookup } from '../../vfs/resolve.ts'
import { has, parseFlags } from '../flags.ts'
import { fail, ok, span, textLines } from '../output.ts'
import type { Span } from '../output.ts'
import type { Command, CommandContext } from '../registry.ts'

/** Resolves input from stdin, else by concatenating file arguments. */
function readInput(
  ctx: CommandContext,
  paths: string[],
): { ok: true; text: string } | { ok: false; message: string } {
  if (paths.length === 0) {
    if (ctx.stdin === null) return { ok: false, message: 'no input' }
    return { ok: true, text: ctx.stdin }
  }

  const chunks: string[] = []
  for (const path of expandArgs(ctx.root, ctx.cwd, paths)) {
    const node = lookup(ctx.root, path)
    if (!node) return { ok: false, message: `${path}: no such file or directory` }
    if (isDir(node)) return { ok: false, message: `${path}: is a directory` }
    chunks.push(node.content)
  }
  return { ok: true, text: chunks.join('\n') }
}

export const grep: Command = {
  name: 'grep',
  summary: 'print lines matching a pattern',
  usage: 'grep [-i] [-n] [-v] [-c] <pattern> [path...]',
  completesPaths: true,
  run(ctx) {
    const parsed = parseFlags(ctx.argv)
    const pattern = parsed.positional.shift()
    if (pattern === undefined) {
      return fail('grep', 'no pattern given', 'usage: grep [-i] <pattern> [path...]')
    }

    const insensitive = has(parsed, 'i', 'ignore-case')
    const invert = has(parsed, 'v', 'invert-match')
    const numbered = has(parsed, 'n', 'line-number')
    const countOnly = has(parsed, 'c', 'count')

    let matcher: RegExp
    try {
      matcher = new RegExp(pattern, insensitive ? 'i' : '')
    } catch {
      return fail('grep', `invalid pattern: ${pattern}`)
    }

    const input = readInput(ctx, parsed.positional)
    if (!input.ok) return fail('grep', input.message)

    const lines: Span[][] = []
    let count = 0

    input.text.split('\n').forEach((line, index) => {
      if (matcher.test(line) === invert) return
      count++
      if (countOnly) return

      const prefix: Span[] = numbered
        ? [span(`${index + 1}`, 'faint'), span(':', 'faint')]
        : []

      // Highlight the match itself, which is the whole point of grep.
      if (invert) {
        lines.push([...prefix, span(line)])
        return
      }
      const found = line.match(matcher)
      if (!found || found.index === undefined) {
        lines.push([...prefix, span(line)])
        return
      }
      lines.push([
        ...prefix,
        span(line.slice(0, found.index)),
        { text: found[0], tone: 'accent', bold: true },
        span(line.slice(found.index + found[0].length)),
      ])
    })

    if (countOnly) return ok(textLines(String(count)))
    // grep exits 1 when nothing matched; `||` depends on it.
    return { output: lines.length > 0 ? [{ kind: 'lines', lines }] : [], code: count > 0 ? 0 : 1 }
  },
}

function sliceCommand(name: 'head' | 'tail'): Command {
  return {
    name,
    summary: name === 'head' ? 'print the first lines of input' : 'print the last lines of input',
    usage: `${name} [-n count] [path...]`,
    completesPaths: true,
    run(ctx) {
      const parsed = parseFlags(ctx.argv)
      // Accepts `-n 5`, `--n=5`, and the bare `-5` shorthand.
      let count = 10
      const bare = ctx.argv.find((arg) => /^-\d+$/.test(arg))
      if (bare) count = Number.parseInt(bare.slice(1), 10)
      else if (parsed.values.has('n')) count = Number.parseInt(parsed.values.get('n')!, 10)
      else if (parsed.flags.has('n')) {
        const next = parsed.positional.shift()
        count = next ? Number.parseInt(next, 10) : 10
      }
      if (!Number.isFinite(count) || count < 0) return fail(name, 'invalid line count')

      const paths = parsed.positional.filter((arg) => !/^-\d+$/.test(arg))
      const input = readInput(ctx, paths)
      if (!input.ok) return fail(name, input.message)

      const all = input.text.split('\n')
      const chosen = name === 'head' ? all.slice(0, count) : all.slice(-count)
      return ok({ kind: 'lines', lines: chosen.map((line) => [span(line)]) })
    },
  }
}

export const head = sliceCommand('head')
export const tail = sliceCommand('tail')

export const wc: Command = {
  name: 'wc',
  summary: 'count lines, words, and characters',
  usage: 'wc [-l] [-w] [-c] [path...]',
  completesPaths: true,
  run(ctx) {
    const parsed = parseFlags(ctx.argv)
    const input = readInput(ctx, parsed.positional)
    if (!input.ok) return fail('wc', input.message)

    const lines = input.text === '' ? 0 : input.text.split('\n').length
    const words = input.text.split(/\s+/).filter(Boolean).length
    const chars = input.text.length

    const onlyLines = has(parsed, 'l', 'lines')
    const onlyWords = has(parsed, 'w', 'words')
    const onlyChars = has(parsed, 'c', 'chars')

    if (onlyLines) return ok(textLines(String(lines)))
    if (onlyWords) return ok(textLines(String(words)))
    if (onlyChars) return ok(textLines(String(chars)))

    return ok({
      kind: 'lines',
      lines: [
        [
          span(String(lines).padStart(6)),
          span(String(words).padStart(8)),
          span(String(chars).padStart(8)),
          span('  '),
          span(parsed.positional.join(' ') || 'stdin', 'faint'),
        ],
      ],
    })
  },
}

export const echo: Command = {
  name: 'echo',
  summary: 'print arguments',
  usage: 'echo [text...]',
  run(ctx) {
    return ok(textLines(ctx.argv.join(' ')))
  },
}
