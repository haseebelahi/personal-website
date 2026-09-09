import test from 'node:test'
import assert from 'node:assert/strict'

import { parse } from './parse.ts'

function jobs(input: string) {
  const result = parse(input)
  assert.equal(result.ok, true, `expected parse to succeed: ${input}`)
  return result.ok ? result.jobs : []
}

function fails(input: string): string {
  const result = parse(input)
  assert.equal(result.ok, false, `expected parse to fail: ${input}`)
  return result.ok ? '' : result.error
}

test('splits a bare command', () => {
  assert.deepEqual(jobs('ls'), [{ pipeline: [{ name: 'ls', argv: [] }], joinedBy: null }])
})

test('collapses runs of whitespace', () => {
  const [job] = jobs('  cat   about.md  ')
  assert.deepEqual(job.pipeline, [{ name: 'cat', argv: ['about.md'] }])
})

test('keeps flags as ordinary arguments', () => {
  const [job] = jobs('ls -al --color projects')
  assert.deepEqual(job.pipeline[0].argv, ['-al', '--color', 'projects'])
})

test('single quotes are literal', () => {
  const [job] = jobs("echo 'hello  world' \\$HOME")
  assert.deepEqual(job.pipeline[0].argv, ['hello  world', '$HOME'])
})

test('double quotes honour escapes', () => {
  const [job] = jobs('echo "a \\"b\\" c"')
  assert.deepEqual(job.pipeline[0].argv, ['a "b" c'])
})

test('an empty quoted string is still an argument', () => {
  const [job] = jobs('grep ""')
  assert.deepEqual(job.pipeline[0].argv, [''])
})

test('builds a pipeline', () => {
  const [job] = jobs('cat about.md | grep -i engineer | head -3')
  assert.deepEqual(
    job.pipeline.map((c) => c.name),
    ['cat', 'grep', 'head'],
  )
})

test('sequences jobs and records the joining operator', () => {
  const parsed = jobs('ls && cat about.md ; whoami || help')
  assert.deepEqual(
    parsed.map((j) => [j.pipeline[0].name, j.joinedBy]),
    [
      ['ls', null],
      ['cat', '&&'],
      ['whoami', ';'],
      ['help', '||'],
    ],
  )
})

test('a trailing operator is not an error', () => {
  assert.equal(jobs('ls ;').length, 1)
})

test('an empty line parses to no jobs', () => {
  assert.deepEqual(jobs('   '), [])
})

test('rejects unterminated quotes', () => {
  assert.match(fails("cat 'about.md"), /unterminated single quote/)
  assert.match(fails('cat "about.md'), /unterminated double quote/)
})

test('rejects unsupported shell features by name', () => {
  assert.match(fails('sleep 5 &'), /background jobs/)
  assert.match(fails('ls > out.txt'), /redirection/)
  assert.match(fails('cat < in.txt'), /redirection/)
})

test('rejects a pipe with no left-hand command', () => {
  assert.match(fails('| grep x'), /syntax error/)
})
