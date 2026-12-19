import test from 'node:test'
import assert from 'node:assert/strict'

import { looksLikeQuestion } from './question.ts'
import { suggest, distance } from './suggest.ts'

const known = new Set(['ls', 'cat', 'pwd', 'claude', 'about'])
const isCommand = (name: string) => known.has(name)

test('questions ending in a question mark are recognised', () => {
  assert.equal(looksLikeQuestion('what does he do?', isCommand), true)
  assert.equal(looksLikeQuestion('coffee or tea?', isCommand), true)
})

test('sentence starters are recognised', () => {
  for (const input of [
    'what does he do',
    'who is haseeb',
    'how do I contact him',
    'tell me about his work',
    'show me his projects',
    'can he build a team',
  ]) {
    assert.equal(looksLikeQuestion(input, isCommand), true, input)
  }
})

test('four or more words read as a sentence', () => {
  assert.equal(looksLikeQuestion('haseeb builds ai agents at work', isCommand), true)
  assert.equal(looksLikeQuestion('interesting project list', isCommand), false)
})

test('known commands are never questions', () => {
  assert.equal(looksLikeQuestion('ls', isCommand), false)
  assert.equal(looksLikeQuestion('cat about.md', isCommand), false)
  assert.equal(looksLikeQuestion('about', isCommand), false)
  assert.equal(looksLikeQuestion('ls projects now please', isCommand), false)
})

test('shell syntax is never a question', () => {
  assert.equal(looksLikeQuestion('cat about.md | grep engineer', isCommand), false)
  assert.equal(looksLikeQuestion('ls && what is this', isCommand), false)
})

test('single unknown words are not questions', () => {
  assert.equal(looksLikeQuestion('xyz', isCommand), false)
  assert.equal(looksLikeQuestion('what', isCommand), false)
  assert.equal(looksLikeQuestion('', isCommand), false)
})

test('suggestions require a small edit distance', () => {
  const names = ['cat', 'ls', 'pwd', 'help', 'what']
  assert.equal(distance('pdw', 'pwd'), 1)
  // `what` is two edits from `cat`; it must not produce a suggestion.
  assert.equal(suggest('what', ['cat', 'ls', 'pwd', 'help']), null)
  assert.equal(suggest('pdw', names), 'pwd')
  assert.equal(suggest('cta', ['cat', 'ls']), 'cat')
  assert.equal(suggest('zzz', names), null)
})
