/**
 * Browser-side client for `/api/chat`.
 *
 * Owns the transport — POST, NDJSON framing, abort — and nothing else. Both
 * the terminal and the simple site's chat panel present conversations very
 * differently, but they must agree on how a reply arrives, so the parsing
 * lives here exactly once.
 */

import type { ClientAction } from './tools'
import { getTurnstileToken } from './turnstile-client'

export interface ChatWireMessage {
  role: 'user' | 'assistant'
  content: string
}

export type ChatStreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; path?: string }
  | { type: 'action'; action: ClientAction }
  | { type: 'error'; message: string }
  | { type: 'done' }

export interface StreamChatOptions {
  messages: ChatWireMessage[]
  /** Which face of the site is asking; shapes the reply and the tool list. */
  surface?: 'terminal' | 'page'
  /** Signed token from a previous verification; skips Turnstile on later turns. */
  conversationToken?: string
  /** Pre-fetched widget token; otherwise fetched lazily when the gate is on. */
  turnstileToken?: string
  signal?: AbortSignal
  onEvent: (event: ChatStreamEvent) => void
}

/**
 * Streams one reply, invoking `onEvent` as events arrive.
 *
 * Resolves with the assembled assistant text so the caller can append it to
 * its own history. Never throws for an aborted request — that is a normal
 * outcome when the visitor leaves or cancels.
 */
export async function streamChat({
  messages,
  surface = 'terminal',
  conversationToken,
  turnstileToken,
  signal,
  onEvent,
}: StreamChatOptions): Promise<{
  text: string
  aborted: boolean
  conversationToken?: string
}> {
  let text = ''
  let issuedConversationToken: string | undefined

  try {
    // The first message of a gated conversation gets a widget token; later
    // ones carry the signed conversation token and skip Turnstile entirely.
    let widgetToken = turnstileToken
    if (!widgetToken && !conversationToken) {
      widgetToken = await getTurnstileToken()
    }

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages, turnstileToken: widgetToken, conversationToken, surface }),
      signal,
    })

    if (!response.ok || !response.body) {
      const detail = (await response.json().catch(() => null)) as { error?: string } | null
      onEvent({
        type: 'error',
        message: detail?.error ?? `request failed (${response.status})`,
      })
      return { text, aborted: false }
    }

    issuedConversationToken = response.headers.get('X-Chat-Conversation') ?? undefined

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      // Newline-delimited JSON; the trailing fragment may be incomplete.
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        if (!line.trim()) continue
        let event: ChatStreamEvent
        try {
          event = JSON.parse(line)
        } catch {
          continue
        }
        if (event.type === 'text') text += event.delta
        onEvent(event)
      }
    }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      return { text, aborted: true, conversationToken: issuedConversationToken }
    }
    onEvent({
      type: 'error',
      message: error instanceof Error ? error.message : 'request failed',
    })
  }

  return { text, aborted: false, conversationToken: issuedConversationToken }
}
