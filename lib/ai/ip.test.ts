import test from 'node:test'
import assert from 'node:assert/strict'

import { clientIp } from './ip.ts'

function headers(init: Record<string, string>): Pick<Headers, 'get'> {
  return new Headers(init)
}

test('prefers x-real-ip over x-forwarded-for', () => {
  assert.equal(
    clientIp(headers({ 'x-real-ip': '203.0.113.7', 'x-forwarded-for': '198.51.100.1, 10.0.0.1' })),
    '203.0.113.7',
  )
})

test('falls back to the first x-forwarded-for entry', () => {
  assert.equal(
    clientIp(headers({ 'x-forwarded-for': ' 198.51.100.1 , 10.0.0.1' })),
    '198.51.100.1',
  )
})

test('returns unknown when neither header is present', () => {
  assert.equal(clientIp(headers({})), 'unknown')
  assert.equal(clientIp(headers({ 'x-real-ip': '  ', 'x-forwarded-for': '' })), 'unknown')
})
