import test from 'node:test'
import assert from 'node:assert/strict'

import {
  checkRateLimit,
  evictOldest,
  interpretRedisResult,
  memoryLimit,
  RATE_LIMIT,
  sweepExpired,
  usingSharedStore,
} from './ratelimit.ts'

/**
 * Exercises the in-memory backend, which is what runs when no shared store is
 * configured. Verifying this here rather than against the live route keeps the
 * check free — the alternative is 16 billed model calls.
 */

test('the in-memory backend is what runs without credentials', () => {
  assert.equal(usingSharedStore(), false)
})

test('allows requests up to the limit, then blocks', async () => {
  const ip = `test-${Math.random()}`

  for (let i = 1; i <= RATE_LIMIT.MAX_REQUESTS; i++) {
    const result = await checkRateLimit(ip)
    assert.equal(result.allowed, true, `request ${i} should be allowed`)
    assert.equal(result.remaining, RATE_LIMIT.MAX_REQUESTS - i)
  }

  const blocked = await checkRateLimit(ip)
  assert.equal(blocked.allowed, false)
  assert.equal(blocked.remaining, 0)
  assert.ok(blocked.resetIn > 0 && blocked.resetIn <= RATE_LIMIT.WINDOW_SECONDS)
})

test('counts each address separately', async () => {
  const a = `a-${Math.random()}`
  const b = `b-${Math.random()}`

  for (let i = 0; i < RATE_LIMIT.MAX_REQUESTS + 2; i++) await checkRateLimit(a)

  const first = await checkRateLimit(b)
  assert.equal(first.allowed, true, 'one address exhausting its quota must not block another')
  assert.equal(first.remaining, RATE_LIMIT.MAX_REQUESTS - 1)
})


test('interprets the atomic Redis script reply and rejects garbage', () => {
  assert.deepEqual(interpretRedisResult([1, 3600]), {
    allowed: true,
    remaining: RATE_LIMIT.MAX_REQUESTS - 1,
    resetIn: 3600,
  })
  const blocked = interpretRedisResult([RATE_LIMIT.MAX_REQUESTS + 1, 120])
  assert.equal(blocked?.allowed, false)
  assert.equal(blocked?.remaining, 0)
  assert.equal(blocked?.resetIn, 120)
  // A missing TTL falls back to the full window rather than reporting 0.
  assert.equal(interpretRedisResult([2, -1])?.resetIn, RATE_LIMIT.WINDOW_SECONDS)
  assert.equal(interpretRedisResult(null), null)
  assert.equal(interpretRedisResult('nope'), null)
  assert.equal(interpretRedisResult([1]), null)
})

test('sweeps expired entries in place', () => {
  const store = new Map([
    ['a', { count: 1, expiresAt: 100 }],
    ['b', { count: 1, expiresAt: 200 }],
  ])
  sweepExpired(store, 150)
  assert.deepEqual([...store.keys()], ['b'])
})

test('evicts oldest entries down to the ceiling', () => {
  const store = new Map<string, unknown>([
    ['a', 1],
    ['b', 2],
    ['c', 3],
  ])
  evictOldest(store, 2)
  assert.deepEqual([...store.keys()], ['b', 'c'])
})

test('the in-memory backend resets an address after its window expires', () => {
  const key = `chat:expiry-${Math.random()}`
  const t0 = 1_700_000_000_000
  const first = memoryLimit(key, t0)
  assert.equal(first.allowed, true)

  const later = t0 + RATE_LIMIT.WINDOW_SECONDS * 1000 + 1
  const afterExpiry = memoryLimit(key, later)
  assert.equal(afterExpiry.allowed, true)
  assert.equal(afterExpiry.remaining, RATE_LIMIT.MAX_REQUESTS - 1)
})
