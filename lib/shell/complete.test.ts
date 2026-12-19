import test from 'node:test'
import assert from 'node:assert/strict'

import type { VDir, VFile } from '../vfs/types.ts'
import { completeAt } from './complete.ts'
import { createRegistry } from './commands/index.ts'

function file(name: string, path: string): VFile {
  return {
    kind: 'file',
    name,
    path,
    slug: path.slice(1).replace(/\.md$/, ''),
    ext: 'md',
    size: 10,
    mtime: '2026-01-01T00:00:00Z',
    meta: {},
    content: '',
  }
}

const root: VDir = {
  kind: 'dir',
  name: '/',
  path: '/',
  size: 2,
  mtime: '2026-01-01T00:00:00Z',
  meta: {},
  children: [
    {
      kind: 'dir',
      name: 'projects',
      path: '/projects',
      size: 1,
      mtime: '2026-01-01T00:00:00Z',
      meta: {},
      children: [file('claudia.md', '/projects/claudia.md')],
    },
    file('about.md', '/about.md'),
    file('contact.md', '/contact.md'),
  ],
}

const registry = createRegistry()

function complete(input: string, position = input.length, cwd = '/') {
  return completeAt({ input, position, cwd, root, registry })
}

test('command names complete in the first position', () => {
  assert.deepEqual(complete('ca').candidates, ['cat'])
  assert.ok(complete('he').candidates.includes('help'))
})

test('completion treats text after ; as a fresh command line', () => {
  const result = complete('ls; ca')
  assert.equal(result.word, 'ca')
  assert.equal(result.start, 4)
  assert.deepEqual(result.candidates, ['cat'])
})

test('completion treats text after && and || as a fresh command line', () => {
  assert.deepEqual(complete('ls && ca').candidates, ['cat'])
  assert.deepEqual(complete('ls || ca').candidates, ['cat'])
  assert.deepEqual(complete('ls && cd pro').candidates, ['projects/'])
})

test('argument completion starts after a separator too', () => {
  const result = complete('cd projects && cat ab')
  assert.equal(result.word, 'ab')
  assert.equal(result.start, 'cd projects && cat '.length)
  assert.deepEqual(result.candidates, ['about.md'])
})

test('separators inside quotes do not split the line', () => {
  // The `;` is inside the quoted argument, so the first word is still `cat`
  // (not a fresh command line) — arguments fall back to path completion.
  const result = complete('cat "a; b" ab')
  assert.deepEqual(result.candidates, ['about.md'])
})

test('theme completes its own theme names', () => {
  assert.deepEqual(complete('theme ').candidates, ['dark', 'light', 'retro'])
  assert.deepEqual(complete('theme li').candidates, ['light'])
  assert.deepEqual(complete('echo ok; theme re').candidates, ['retro'])
})

test('help completes command names', () => {
  const candidates = complete('help co').candidates
  assert.deepEqual(candidates, ['code', 'codex', 'contact'])
  assert.deepEqual(complete('help cat ').candidates, [])
})

test('resume completes --pdf', () => {
  assert.deepEqual(complete('resume ').candidates, ['--pdf'])
  assert.deepEqual(complete('resume --p').candidates, ['--pdf'])
  assert.deepEqual(complete('resume nope').candidates, [])
})

test('commands without a hook fall back to path completion', () => {
  assert.deepEqual(complete('cat ab').candidates, ['about.md'])
  assert.deepEqual(complete('code pro').candidates, ['projects/'])
  assert.deepEqual(complete('open pro').candidates, ['projects/'])
})

test('path completion follows the working directory', () => {
  assert.deepEqual(complete('cat cla', 'cat cla'.length, '/projects').candidates, [
    'claudia.md',
  ])
})
