import 'server-only'

/**
 * Cloudflare Turnstile verification.
 *
 * Skipped entirely when no secret is configured, so the feature works in
 * development and on a fork without Cloudflare credentials. In production the
 * absence of a secret means the only protection is the rate limiter — the
 * route says so in its health response rather than pretending to be gated.
 */

const SECRET = process.env.TURNSTILE_SECRET_KEY
const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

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
