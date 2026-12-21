/**
 * What a command returns.
 *
 * Commands emit plain data, never React elements. Two consumers read it:
 * the renderer (`components/output/`) turns it into styled DOM, and `toText`
 * flattens it for pipes. Keeping output as data is what lets `ls | grep`
 * work at all, and keeps commands trivially testable.
 */

import type { VNode } from '../vfs/types.ts'

export type Tone =
  | 'default'
  | 'dim'
  | 'faint'
  | 'accent'
  | 'ok'
  | 'warn'
  | 'error'
  | 'dir'
  | 'link'
  | 'tag'

/** An inline run of text with optional styling and behaviour. */
export interface Span {
  text: string
  tone?: Tone
  bold?: boolean
  /** Renders as an anchor to an external URL. */
  href?: string
  /** Renders as a clickable target that runs this command when clicked. */
  run?: string
}

export interface ListingEntry {
  name: string
  path: string
  kind: 'file' | 'dir'
  size: number
  mtime: string
  /** Shown in long mode; usually the frontmatter description. */
  description?: string
}

export type OutputNode =
  /** Generic styled lines — the workhorse. */
  | { kind: 'lines'; lines: Span[][] }
  /** `ls`; column layout is decided at render time from the viewport width. */
  | { kind: 'listing'; entries: ListingEntry[]; long: boolean }
  /** Rendered markdown, for `cat` and friends. */
  | { kind: 'markdown'; source: string; path?: string }
  /** Preformatted character art — never reflowed. */
  | { kind: 'art'; lines: string[]; tone?: Tone }
  /**
   * Character art beside a block of lines, as `neofetch` does.
   *
   * A separate node kind rather than padded text because box-drawing glyphs
   * fall outside the mono font's metrics — padding by character count leaves
   * the right column visibly ragged, so the two columns must be real elements.
   */
  | {
      kind: 'split'
      left: string[]
      /** Inverted art shown by CSS in the light theme. */
      leftInk?: string[]
      right: Span[][]
      leftTone?: Tone
    }
  /** A single call-out line, optionally with a follow-up hint. */
  | { kind: 'notice'; tone: Tone; text: string; hint?: string }
  /** The bordered start screen shown when entering an assistant mode. */
  | { kind: 'agent'; agent: 'claude' | 'codex'; blurb: string; examples: string[] }

export interface CommandResult {
  output: OutputNode[]
  /** Shell exit status. Non-zero short-circuits `&&` and satisfies `||`. */
  code: number
}

// --- Construction helpers -------------------------------------------------

export function span(text: string, tone?: Tone): Span {
  return tone ? { text, tone } : { text }
}

/** One or more plain lines of a single tone. */
export function textLines(text: string, tone?: Tone): OutputNode {
  return {
    kind: 'lines',
    lines: text.split('\n').map((line) => [span(line, tone)]),
  }
}

export function ok(...output: OutputNode[]): CommandResult {
  return { output, code: 0 }
}

export function empty(): CommandResult {
  return { output: [], code: 0 }
}

/** A failure, phrased the way a shell phrases it: `cmd: what went wrong`. */
export function fail(command: string, message: string, hint?: string): CommandResult {
  return {
    output: [{ kind: 'notice', tone: 'error', text: `${command}: ${message}`, hint }],
    code: 1,
  }
}

export function nodeTone(node: VNode): Tone {
  return node.kind === 'dir' ? 'dir' : 'default'
}

// --- Flattening -----------------------------------------------------------

function listingToText(entries: ListingEntry[]): string {
  // Real shells switch to one-per-line when stdout is not a terminal, which
  // is exactly the situation a pipe puts us in.
  return entries.map((entry) => entry.name).join('\n')
}

/** Flattens output for consumption by the next command in a pipeline. */
export function toText(nodes: OutputNode[]): string {
  const chunks: string[] = []
  for (const node of nodes) {
    switch (node.kind) {
      case 'lines':
        chunks.push(node.lines.map((line) => line.map((s) => s.text).join('')).join('\n'))
        break
      case 'listing':
        chunks.push(listingToText(node.entries))
        break
      case 'markdown':
        chunks.push(node.source)
        break
      case 'art':
        chunks.push(node.lines.join('\n'))
        break
      case 'split': {
        // Flattened side by side, so `neofetch | grep Role` still works.
        const width = Math.max(...node.left.map((line) => line.length), 0)
        const height = Math.max(node.left.length, node.right.length)
        const rows: string[] = []
        for (let i = 0; i < height; i++) {
          const left = (node.left[i] ?? '').padEnd(width)
          const right = (node.right[i] ?? []).map((s) => s.text).join('')
          rows.push(`${left}  ${right}`.trimEnd())
        }
        chunks.push(rows.join('\n'))
        break
      }
      case 'notice':
        chunks.push(node.hint ? `${node.text}\n${node.hint}` : node.text)
        break
      case 'agent':
        chunks.push([node.agent, node.blurb, ...node.examples].join('\n'))
        break
    }
  }
  return chunks.filter((chunk) => chunk.length > 0).join('\n')
}
