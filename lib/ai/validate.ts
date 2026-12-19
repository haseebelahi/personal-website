/**
 * Validation for the chat request body.
 *
 * The browser is untrusted: anything that is not a plain `user`/`assistant`
 * text turn is rejected before it can reach the model. System and tool roles
 * are never accepted from the client — the system prompt is built on the
 * server and tool results only come from our own tool loop.
 *
 * Length limits are asymmetric. A visitor's question is capped tightly and
 * rejected if over; assistant turns are the model's own earlier replies, which
 * are routinely 1–3k characters, so they get a generous cap and are truncated
 * rather than rejected. Long conversations are trimmed from the oldest end,
 * never refused: the latest user message always goes through.
 */

export const MAX_USER_MESSAGE_LENGTH = 800
export const MAX_ASSISTANT_MESSAGE_LENGTH = 8000
export const MAX_HISTORY = 12
/** Ceiling on the characters forwarded upstream, across the kept history. */
export const MAX_TOTAL_CHARS = 16000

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

    if (role === 'user') {
      if (content.length > MAX_USER_MESSAGE_LENGTH) {
        return {
          ok: false,
          error: `message too long (max ${MAX_USER_MESSAGE_LENGTH} characters)`,
        }
      }
      messages.push({ role, content })
    } else {
      // Model replies can exceed the cap; trim rather than fail the turn.
      messages.push({
        role,
        content:
          content.length > MAX_ASSISTANT_MESSAGE_LENGTH
            ? content.slice(0, MAX_ASSISTANT_MESSAGE_LENGTH)
            : content,
      })
    }
  }

  const latest = messages[messages.length - 1]
  if (latest.role !== 'user') {
    return { ok: false, error: 'last message must be from the user' }
  }

  // Keep only the trailing turns, then drop the oldest until the budget fits
  // and the history starts on a user turn. The loop stops at one message, so
  // the latest user message is always kept.
  const recent = messages.slice(-MAX_HISTORY)
  let total = recent.reduce((sum, message) => sum + message.content.length, 0)
  while (recent.length > 1 && (total > MAX_TOTAL_CHARS || recent[0].role !== 'user')) {
    total -= recent[0].content.length
    recent.shift()
  }

  return { ok: true, messages: recent }
}
