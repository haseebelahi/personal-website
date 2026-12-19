import test from 'node:test'
import assert from 'node:assert/strict'

// Set before the module reads it at import time.
process.env.TURNSTILE_SECRET_KEY = 'test-turnstile-secret'

const { issueConversationToken, verifyChatGate, verifyConversationToken } = await import(
  './turnstile.ts'
)

test('conversation tokens verify, expire, and reject tampering', async () => {
  const now = 1_700_000_000_000
  const token = await issueConversationToken(now)
  assert.equal(await verifyConversationToken(token, now + 1000), true)

  // Expired after the one-hour TTL.
  assert.equal(await verifyConversationToken(token, now + 60 * 60 * 1000 + 1), false)

  // Tampered payload or signature.
  const [, signature] = token.split('.')
  assert.equal(await verifyConversationToken(`${now + 9999999}.${signature}`, now), false)
  assert.equal(await verifyConversationToken(`${token.slice(0, -2)}00`, now), false)
  assert.equal(await verifyConversationToken('garbage', now), false)
  assert.equal(await verifyConversationToken(undefined, now), false)
})

test('the gate accepts a valid conversation token without calling Turnstile', async () => {
  const token = await issueConversationToken()
  const result = await verifyChatGate({ conversationToken: token }, '127.0.0.1')
  assert.deepEqual(result, { ok: true })
})

test('the gate rejects a missing or bogus token', async () => {
  assert.equal((await verifyChatGate({}, '127.0.0.1')).ok, false)
  assert.equal((await verifyChatGate({ conversationToken: 'bogus' }, '127.0.0.1')).ok, false)
})
