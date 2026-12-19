import { after } from 'next/server'

import { buildSystemPrompt, type Surface } from '@/lib/ai/prompt'
import { checkRateLimit, RATE_LIMIT, usingSharedStore } from '@/lib/ai/ratelimit'
import { runTool, toolsFor, type ClientAction } from '@/lib/ai/tools'
import { turnstileConfigured, verifyChatGate } from '@/lib/ai/turnstile'
import { validateChatMessages } from '@/lib/ai/validate'
import { getFilesystem } from '@/lib/content'

/**
 * The chat route behind the `claude` and `codex` commands.
 *
 * Runs an OpenAI-shaped tool-calling loop against OpenRouter and streams the
 * result to the browser as newline-delimited JSON events. The loop runs here,
 * on the server, so the key never reaches the client and the model can only
 * ever ask the browser to do things the terminal already does.
 */

const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions'

/**
 * `openrouter/auto` picks a model per prompt, so cost is not fixed. Override
 * with OPENROUTER_MODEL to pin a specific one (e.g. `anthropic/claude-haiku-4.5`).
 */
const MODEL = process.env.OPENROUTER_MODEL ?? 'openrouter/auto'

const MAX_TOKENS = 1024
/** Tool round trips before we stop. Two is plenty for read-then-answer. */
const MAX_TOOL_ROUNDS = 3

/** Shown to the visitor when something breaks upstream; detail is logged only. */
const GENERIC_ERROR = 'claude: something went wrong on this host — try again in a moment.'

// --- Wire types ------------------------------------------------------------

interface ToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] }
  | { role: 'tool'; tool_call_id: string; content: string }

/** Events streamed to the browser. */
type StreamEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool'; name: string; path?: string }
  | { type: 'action'; action: ClientAction }
  | { type: 'error'; message: string }
  | { type: 'done' }

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) return forwarded.split(',')[0].trim()
  return request.headers.get('x-real-ip') ?? 'unknown'
}

function badRequest(message: string, status = 400) {
  return Response.json({ error: message }, { status })
}

/** Accumulates streamed `tool_calls` deltas, which arrive in fragments. */
function mergeToolCallDeltas(
  into: Map<number, ToolCall>,
  deltas: {
    index: number
    id?: string
    function?: { name?: string; arguments?: string }
  }[],
): void {
  for (const delta of deltas) {
    const existing = into.get(delta.index) ?? {
      id: '',
      type: 'function' as const,
      function: { name: '', arguments: '' },
    }
    if (delta.id) existing.id = delta.id
    if (delta.function?.name) existing.function.name += delta.function.name
    if (delta.function?.arguments) existing.function.arguments += delta.function.arguments
    into.set(delta.index, existing)
  }
}

export async function POST(request: Request) {
  const apiKey = process.env.OPENROUTER_API_KEY
  if (!apiKey) {
    // An in-fiction failure: the command exists, the machine is not configured.
    return badRequest('claude: no model configured on this host (OPENROUTER_API_KEY unset)', 503)
  }

  let payload: {
    messages?: unknown
    turnstileToken?: unknown
    conversationToken?: unknown
    surface?: unknown
  }
  try {
    payload = await request.json()
  } catch {
    return badRequest('malformed request')
  }

  const validation = validateChatMessages(payload.messages)
  if (!validation.ok) return badRequest(validation.error)

  // Which face of the site is asking. Changes the advice the model gives and
  // which tools make sense — there is no editor to open on the plain site.
  const surface: Surface = payload.surface === 'page' ? 'page' : 'terminal'
  const tools = toolsFor(surface)

  const ip = clientIp(request)

  const gate = await verifyChatGate(
    {
      turnstileToken:
        typeof payload.turnstileToken === 'string' ? payload.turnstileToken : undefined,
      conversationToken:
        typeof payload.conversationToken === 'string' ? payload.conversationToken : undefined,
    },
    ip,
  )
  if (!gate.ok) return badRequest('verification failed — reload and try again', 403)

  const limit = await checkRateLimit(ip)
  if (!limit.allowed) {
    return badRequest(
      `rate limit reached (${RATE_LIMIT.MAX_REQUESTS}/hour) — try again in ${Math.ceil(
        limit.resetIn / 60,
      )} minutes`,
      429,
    )
  }

  const root = getFilesystem()

  // Already validated above: user/assistant turns only, capped per message,
  // per history length, and in total.
  const history: ChatMessage[] = validation.messages

  const messages: ChatMessage[] = [
    { role: 'system', content: buildSystemPrompt(surface) },
    ...history,
  ]

  const encoder = new TextEncoder()

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`))
      }

      try {
        for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
          const lastRound = round === MAX_TOOL_ROUNDS

          const response = await fetch(OPENROUTER_URL, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
              // OpenRouter uses these for attribution on its dashboards.
              'HTTP-Referer': process.env.SITE_URL ?? 'https://haseebelahi.dev',
              'X-Title': 'haseebelahi.dev',
            },
            body: JSON.stringify({
              model: MODEL,
              messages,
              // On the final round, drop the tools so the model is forced to
              // answer rather than requesting another call we will not run.
              ...(lastRound ? {} : { tools, tool_choice: 'auto' }),
              max_tokens: MAX_TOKENS,
              stream: true,
            }),
          })

          if (!response.ok || !response.body) {
            const detail = await response.text().catch(() => '')
            console.error(
              `[chat] upstream error ${response.status}: ${detail.slice(0, 500)}`,
            )
            send({ type: 'error', message: GENERIC_ERROR })
            break
          }

          const reader = response.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          let assistantText = ''
          const toolCalls = new Map<number, ToolCall>()
          let finishReason: string | null = null

          // Server-sent events: `data: {...}` lines, terminated by [DONE].
          readLoop: while (true) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })

            const lines = buffer.split('\n')
            buffer = lines.pop() ?? ''

            for (const line of lines) {
              const trimmed = line.trim()
              if (!trimmed.startsWith('data:')) continue
              const data = trimmed.slice(5).trim()
              if (data === '[DONE]') break readLoop

              let chunk: {
                choices?: {
                  delta?: {
                    content?: string
                    tool_calls?: {
                      index: number
                      id?: string
                      function?: { name?: string; arguments?: string }
                    }[]
                  }
                  finish_reason?: string | null
                }[]
                error?: { message?: string }
              }
              try {
                chunk = JSON.parse(data)
              } catch {
                // OpenRouter sends periodic comment lines to keep the
                // connection warm; anything unparseable is not fatal.
                continue
              }

              if (chunk.error) {
                console.error('[chat] upstream stream error:', chunk.error.message ?? chunk.error)
                send({ type: 'error', message: GENERIC_ERROR })
                break readLoop
              }

              const choice = chunk.choices?.[0]
              if (!choice) continue
              if (choice.delta?.content) {
                assistantText += choice.delta.content
                send({ type: 'text', delta: choice.delta.content })
              }
              if (choice.delta?.tool_calls) {
                mergeToolCallDeltas(toolCalls, choice.delta.tool_calls)
              }
              if (choice.finish_reason) finishReason = choice.finish_reason
            }
          }

          const calls = [...toolCalls.values()].filter((call) => call.function.name)
          if (calls.length === 0 || finishReason === 'stop') break

          messages.push({
            role: 'assistant',
            content: assistantText || null,
            tool_calls: calls,
          })

          for (const call of calls) {
            let path: string | undefined
            try {
              path = JSON.parse(call.function.arguments || '{}').path
            } catch {
              path = undefined
            }
            send({ type: 'tool', name: call.function.name, path })

            const outcome = runTool(root, call.function.name, call.function.arguments)
            if (outcome.action) send({ type: 'action', action: outcome.action })

            messages.push({
              role: 'tool',
              tool_call_id: call.id,
              content: outcome.result,
            })
          }
        }

        send({ type: 'done' })
      } catch (error) {
        console.error('[chat] request failed:', error)
        send({ type: 'error', message: GENERIC_ERROR })
      } finally {
        controller.close()
      }
    },
  })

  after(() => {
    // Cheap operational signal: which commands are actually being used, and
    // whether the limiter is running in its per-instance fallback mode.
    console.log(
      `[chat] ip=${ip} surface=${surface} remaining=${limit.remaining} shared_store=${usingSharedStore()} gated=${turnstileConfigured()}`,
    )
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Accel-Buffering': 'no',
      // Handed back once, after the widget token verified, so the rest of the
      // conversation does not need to run Turnstile again.
      ...(gate.conversationToken ? { 'X-Chat-Conversation': gate.conversationToken } : {}),
    },
  })
}
