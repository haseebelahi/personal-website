/**
 * `claude` and `codex`.
 *
 * Both hand the prompt to the same assistant — one route, one model, one set
 * of tools. They differ only in presentation, which is the point: the site is
 * a shell, and these are the two coding agents you would actually run in one.
 */

import { parseFlags } from '../flags.ts'
import { ok } from '../output.ts'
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
    blurb: 'briefed on Haseeb’s résumé, projects and writing',
  },
  codex: {
    sigil: '◆',
    label: 'Codex',
    blurb: 'same briefing, different badge',
  },
}

/** Clickable starter questions shown in the assistant start screen. */
export const AGENT_EXAMPLES: Record<AgentName, string[]> = {
  claude: [
    'What does Haseeb do at Manifest Global?',
    'Open his most interesting project',
    'How do I get in touch?',
  ],
  codex: [
    'What does Haseeb do at Manifest Global?',
    'Open his most interesting project',
    'How do I get in touch?',
  ],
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
      // opens the prompt. The start screen itself is emitted by startChat so
      // every route into chat mode gets the same welcome box.
      const question = parseFlags(ctx.argv).positional.join(' ').trim()
      ctx.effects.startChat(agent, question || undefined)
      return ok()
    },
  }
}

export const claude = makeAgentCommand('claude')
export const codex = makeAgentCommand('codex')
