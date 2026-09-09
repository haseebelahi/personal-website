import test from 'node:test'
import assert from 'node:assert/strict'

import { checkRateLimit, RATE_LIMIT, usingSharedStore } from './ratelimit.ts'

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
