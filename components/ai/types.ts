import type { AgentName } from '@/lib/shell/registry'

/** A tool call, as shown to the visitor while it happens. */
export interface ToolTrace {
  name: string
  path?: string
}

export interface ChatWireMessage {
  role: 'user' | 'assistant'
  content: string
}

export type StreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; path?: string }
  | { type: 'action'; action: { kind: 'open_editor'; path: string } }
  | { type: 'error'; message: string }
  | { type: 'done' }

export type { AgentName }
