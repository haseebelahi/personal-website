import 'server-only'

/**
 * Cloudflare Turnstile verification.
 *
 * Skipped entirely when no secret is configured, so the feature works in
 * development and on a fork without Cloudflare credentials. In production the
 * absence of a secret means the only protection is the rate limiter — the
 * route says so in its health response rather than pretending to be gated.
 *
 * Verification happens once per conversation: after a widget token passes
 * Cloudflare's siteverify, the server signs a short-lived conversation token
 * (HMAC with a key derived from the secret, no storage) that the client sends
 * on later messages instead of running the challenge again.
 */

const SECRET = process.env.TURNSTILE_SECRET_KEY
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const CONVERSATION_TTL_MS = 60 * 60 * 1000

export function turnstileConfigured(): boolean {
  return Boolean(SECRET)
}

export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  if (!SECRET) return true
  if (!token) return false

  try {
    const body = new FormData()
    body.append('secret', SECRET)
    body.append('response', token)
    body.append('remoteip', ip)

    const response = await fetch(VERIFY_URL, { method: 'POST', body, cache: 'no-store' })
    if (!response.ok) return false
    const result = (await response.json()) as { success?: boolean }
    return result.success === true
  } catch {
    return false
  }
}

const encoder = new TextEncoder()

function toHex(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
  return bytes
}

/** Signing key derived from the Turnstile secret, so no extra env var. */
async function signingKey(): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoder.encode(`haseeb:turnstile-conversation:${SECRET ?? ''}`),
  )
  return crypto.subtle.importKey('raw', digest, { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
    'verify',
  ])
}

export async function issueConversationToken(now = Date.now()): Promise<string> {
  const payload = String(now + CONVERSATION_TTL_MS)
  const signature = await crypto.subtle.sign(
    'HMAC',
    await signingKey(),
    encoder.encode(payload),
  )
  return `${payload}.${toHex(signature)}`
}

export async function verifyConversationToken(
  token: string | undefined,
  now = Date.now(),
): Promise<boolean> {
  if (!SECRET || !token) return false
  const [payload, signatureHex, extra] = token.split('.')
  if (!payload || !signatureHex || extra !== undefined) return false

  const expires = Number(payload)
  if (!Number.isFinite(expires) || expires < now) return false

  const signature = fromHex(signatureHex)
  if (!signature) return false

  try {
    return await crypto.subtle.verify(
      'HMAC',
      await signingKey(),
      signature,
      encoder.encode(payload),
    )
  } catch {
    return false
  }
}

export interface ChatGateInput {
  /** Fresh token from the Turnstile widget (first message). */
  turnstileToken?: string
  /** Signed token returned by an earlier verification (later messages). */
  conversationToken?: string
}

export interface ChatGateResult {
  ok: boolean
  /** Present when this request verified the widget and issued a new token. */
  conversationToken?: string
}

/** Gate on, verify once per conversation, then trust the signed token. */
export async function verifyChatGate(
  input: ChatGateInput,
  ip: string,
): Promise<ChatGateResult> {
  if (!SECRET) return { ok: true }
  if (await verifyConversationToken(input.conversationToken)) return { ok: true }
  if (!(await verifyTurnstile(input.turnstileToken, ip))) return { ok: false }
  return { ok: true, conversationToken: await issueConversationToken() }
}
