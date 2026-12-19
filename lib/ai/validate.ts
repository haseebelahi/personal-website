/**
 * Validation for the chat request body.
 *
 * The browser is untrusted: anything that is not a plain `user`/`assistant`
 * text turn is rejected before it can reach the model. System and tool roles
 * are never accepted from the client — the system prompt is built on the
 * server and tool results only come from our own tool loop.
 */

export const MAX_MESSAGE_LENGTH = 800
export const MAX_HISTORY = 12
/** Ceiling on the characters forwarded upstream, across the kept history. */
export const MAX_TOTAL_CHARS = 6000

export interface IncomingMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ValidationResult =
  | { ok: true; messages: IncomingMessage[] }
  | { ok: false; error: string }

export function validateChatMessages(input: unknown): ValidationResult {
  if (!Array.isArray(input) || input.length === 0) {
    return { ok: false, error: 'no messages' }
  }

  const messages: IncomingMessage[] = []
  for (const raw of input) {
    if (typeof raw !== 'object' || raw === null) {
      return { ok: false, error: 'malformed message' }
    }
    const { role, content } = raw as { role?: unknown; content?: unknown }
    if (role !== 'user' && role !== 'assistant') {
      return { ok: false, error: 'invalid message role' }
    }
    if (typeof content !== 'string' || content.trim() === '') {
      return { ok: false, error: 'message content must be a non-empty string' }
    }
    if (content.length > MAX_MESSAGE_LENGTH) {
      return {
        ok: false,
        error: `message too long (max ${MAX_MESSAGE_LENGTH} characters)`,
      }
    }
    messages.push({ role, content })
  }

  const latest = messages[messages.length - 1]
  if (latest.role !== 'user') {
    return { ok: false, error: 'last message must be from the user' }
  }

  // Only the trailing turns are sent: this is a portfolio Q&A, not a
  // long-running session, and an unbounded history is an unbounded bill.
  const recent = messages.slice(-MAX_HISTORY)
  const total = recent.reduce((sum, message) => sum + message.content.length, 0)
  if (total > MAX_TOTAL_CHARS) {
    return { ok: false, error: 'conversation too long' }
  }

  return { ok: true, messages: recent }
}
