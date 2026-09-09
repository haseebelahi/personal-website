/**
 * `claude` and `codex`.
 *
 * Both hand the prompt to the same assistant — one route, one model, one set
 * of tools. They differ only in presentation, which is the point: the site is
 * a shell, and these are the two coding agents you would actually run in one.
 */

import { parseFlags } from '../flags.ts'
import { ok, span } from '../output.ts'
import type { Span } from '../output.ts'
import type { AgentName, Command, CommandContext } from '../registry.ts'

interface AgentChrome {
  sigil: string
  label: string
  blurb: string
}

export const AGENTS: Record<AgentName, AgentChrome> = {
  claude: {
    sigil: '✦',
    label: 'Claude',
    blurb: 'briefed on Haseeb’s résumé, projects, and writing',
  },
  codex: {
    sigil: '◆',
    label: 'Codex',
    blurb: 'same briefing, different badge',
  },
}

function banner(agent: AgentName): Span[][] {
  const chrome = AGENTS[agent]
  return [
    [
      { text: `${chrome.sigil} ${chrome.label}`, tone: 'accent', bold: true },
      span(`  —  ${chrome.blurb}.`, 'dim'),
    ],
    [
      span('  It can read the files here and open them on your screen. ', 'faint'),
    ],
    [
      span('  ', 'faint'),
      { text: 'exit', tone: 'accent', run: 'exit' },
      span(' or ', 'faint'),
      span('^C', 'accent'),
      span(' to leave.', 'faint'),
    ],
  ]
}

function makeAgentCommand(agent: AgentName): Command {
  const chrome = AGENTS[agent]
  return {
    name: agent,
    summary: `ask ${chrome.label} about Haseeb`,
    usage: `${agent} [question]`,
    details:
      `Starts a conversation. Everything it knows comes from the files in this\n` +
      `filesystem — if it does not know something, it will say so.`,
    run(ctx: CommandContext) {
      // `claude what is codegraph` asks straight away; a bare `claude` just
      // opens the prompt.
      const question = parseFlags(ctx.argv).positional.join(' ').trim()
      ctx.effects.startChat(agent, question || undefined)
      return ok({ kind: 'lines', lines: banner(agent) })
    },
  }
}

export const claude = makeAgentCommand('claude')
export const codex = makeAgentCommand('codex')

/** Leaves chat mode. Hidden: it only makes sense once you are in a chat. */
export const exitCommand: Command = {
  name: 'exit',
  summary: 'leave the assistant',
  hidden: true,
  run() {
    return ok({ kind: 'lines', lines: [[span('not in a chat.', 'faint')]] })
  },
}
