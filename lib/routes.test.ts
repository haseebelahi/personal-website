import assert from 'node:assert/strict'
import test from 'node:test'

import nextConfig from '../next.config.ts'

test('legacy routes redirect permanently', async () => {
  const redirects = (await nextConfig.redirects?.()) ?? []

  const home = redirects.find((rule) => rule.source === '/home')
  assert.ok(home, 'expected a /home redirect')
  assert.equal(home.destination, '/')
  assert.equal(home.permanent, true)

  const oldDeepLink = redirects.find(
    (rule) =>
      rule.source === '/' &&
      Array.isArray(rule.has) &&
      rule.has.some((clause) => clause.type === 'query' && clause.key === 'c'),
  )
  assert.ok(oldDeepLink, 'expected a /?c=… redirect')
  assert.equal(oldDeepLink.destination, '/terminal')
  assert.equal(oldDeepLink.permanent, true)
})
