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
/** Hard ceiling on the in-memory fallback's size. */
const MAX_MEMORY_ENTRIES = 5000

const REDIS_URL = (process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL)?.replace(
  /\/$/,
  '',
)
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN

export function usingSharedStore(): boolean {
  return Boolean(REDIS_URL && REDIS_TOKEN)
}

/**
 * One atomic round trip: increment, set the window on the first hit, and read
 * the TTL. Running this as a Lua script avoids the old INCR-then-EXPIRE race
 * where a failed EXPIRE left a key that never reset, locking the IP forever.
 */
const LIMIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return {count, redis.call('TTL', KEYS[1])}
`

/** Turns the script's `[count, ttl]` reply into a result, or null if malformed. */
export function interpretRedisResult(result: unknown): RateLimitResult | null {
  if (!Array.isArray(result) || result.length < 2) return null
  const count = Number(result[0])
  const ttl = Number(result[1])
  if (!Number.isFinite(count) || count < 0) return null
  return {
    allowed: count <= MAX_REQUESTS,
    remaining: Math.max(0, MAX_REQUESTS - count),
    resetIn: ttl > 0 ? ttl : WINDOW_SECONDS,
  }
}

async function redisLimit(key: string): Promise<RateLimitResult> {
  const response = await fetch(`${REDIS_URL}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${REDIS_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(['EVAL', LIMIT_SCRIPT, '1', key, String(WINDOW_SECONDS)]),
    cache: 'no-store',
  })
  if (!response.ok) throw new Error(`redis ${response.status}`)
  const body = (await response.json()) as { result?: unknown }
  const result = interpretRedisResult(body.result)
  if (!result) throw new Error('redis: unexpected reply')
  return result
}

interface MemoryEntry {
  count: number
  expiresAt: number
}

const memory = new Map<string, MemoryEntry>()

/** Removes expired entries in place. */
export function sweepExpired(store: Map<string, MemoryEntry>, now: number): void {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key)
  }
}

/** Drops the oldest entries until the map is at or below `maxEntries`. */
export function evictOldest(store: Map<string, unknown>, maxEntries: number): void {
  for (const key of store.keys()) {
    if (store.size <= maxEntries) break
    store.delete(key)
  }
}

export function memoryLimit(key: string, now = Date.now()): RateLimitResult {
  const existing = memory.get(key)

  if (!existing || existing.expiresAt <= now) {
    // Sweep before inserting so dead addresses cannot accumulate unbounded.
    if (memory.size >= MAX_MEMORY_ENTRIES) {
      sweepExpired(memory, now)
      if (memory.size >= MAX_MEMORY_ENTRIES) evictOldest(memory, MAX_MEMORY_ENTRIES - 1)
    }
    memory.set(key, { count: 1, expiresAt: now + WINDOW_SECONDS * 1000 })
    return { allowed: true, remaining: MAX_REQUESTS - 1, resetIn: WINDOW_SECONDS }
  }

  existing.count++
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

export const RATE_LIMIT = { WINDOW_SECONDS, MAX_REQUESTS, MAX_MEMORY_ENTRIES }
