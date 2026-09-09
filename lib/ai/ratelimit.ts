import 'server-only'

/**
 * Per-IP rate limiting for the chat route.
 *
 * Two backends. If Upstash Redis REST credentials are present it uses those,
 * which is the only correct option in production: serverless instances do not
 * share memory, so an in-memory counter is per-instance and a visitor who
 * lands on a cold instance starts over. Without credentials it falls back to
 * an in-memory counter, which is right for local development and is better
 * than nothing on a single long-lived instance.
 *
 * The real backstop is neither of these — it is a hard credit limit on the
 * OpenRouter key. This layer exists to stop casual abuse cheaply.
 */

export interface RateLimitResult {
  allowed: boolean
  remaining: number
  /** Seconds until the window resets. */
  resetIn: number
}

const WINDOW_SECONDS = 60 * 60
const MAX_REQUESTS = 15

const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN

export function usingSharedStore(): boolean {
  return Boolean(REDIS_URL && REDIS_TOKEN)
}

/** `INCR` then `EXPIRE` on first hit — one round trip each, no SDK. */
async function redisLimit(key: string): Promise<RateLimitResult> {
  const call = async (command: string[]): Promise<unknown> => {
    const response = await fetch(`${REDIS_URL}/${command.map(encodeURIComponent).join('/')}`, {
      headers: { Authorization: `Bearer ${REDIS_TOKEN}` },
      cache: 'no-store',
    })
    if (!response.ok) throw new Error(`redis ${response.status}`)
    const body = (await response.json()) as { result?: unknown }
    return body.result
  }

  const count = Number(await call(['INCR', key]))
  if (count === 1) await call(['EXPIRE', key, String(WINDOW_SECONDS)])
  const ttl = Number(await call(['TTL', key]))

  return {
    allowed: count <= MAX_REQUESTS,
    remaining: Math.max(0, MAX_REQUESTS - count),
    resetIn: ttl > 0 ? ttl : WINDOW_SECONDS,
  }
}

const memory = new Map<string, { count: number; expiresAt: number }>()

function memoryLimit(key: string): RateLimitResult {
  const now = Date.now()
  const existing = memory.get(key)

  if (!existing || existing.expiresAt <= now) {
    memory.set(key, { count: 1, expiresAt: now + WINDOW_SECONDS * 1000 })
    return { allowed: true, remaining: MAX_REQUESTS - 1, resetIn: WINDOW_SECONDS }
  }

  existing.count++
  // Opportunistic sweep; the map would otherwise grow with every unique IP.
  if (memory.size > 5000) {
    for (const [entryKey, entry] of memory) {
      if (entry.expiresAt <= now) memory.delete(entryKey)
    }
  }

  return {
    allowed: existing.count <= MAX_REQUESTS,
    remaining: Math.max(0, MAX_REQUESTS - existing.count),
    resetIn: Math.ceil((existing.expiresAt - now) / 1000),
  }
}

export async function checkRateLimit(identifier: string): Promise<RateLimitResult> {
  const key = `chat:${identifier}`
  if (usingSharedStore()) {
    try {
      return await redisLimit(key)
    } catch {
      // A rate limiter that fails closed would take the whole feature down
      // with the store; fall back to the local counter instead.
      return memoryLimit(key)
    }
  }
  return memoryLimit(key)
}

export const RATE_LIMIT = { WINDOW_SECONDS, MAX_REQUESTS }
