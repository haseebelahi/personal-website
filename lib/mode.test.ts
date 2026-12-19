import assert from 'node:assert/strict'
import test from 'node:test'

import * as mode from './mode.ts'

/** Install a minimal in-memory localStorage for the duration of a test. */
function withStorage(storage: unknown): () => void {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  })
  return () => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete (globalThis as { localStorage?: unknown }).localStorage
  }
}

function memoryStorage(seed: Record<string, string> = {}) {
  const store = new Map(Object.entries(seed))
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, String(value)),
  }
}

test('mode reads only the two known values', () => {
  for (const [stored, expected] of [
    [null, null],
    ['page', 'page'],
    ['terminal', 'terminal'],
    ['nonsense', null],
  ] as const) {
    const seed: Record<string, string> = stored === null ? {} : { [mode.MODE_KEY]: stored }
    const restore = withStorage(memoryStorage(seed))
    try {
      assert.equal(mode.readMode(), expected)
    } finally {
      restore()
    }
  }
})

test('writeMode stores the value under the mode key', () => {
  const storage = memoryStorage()
  const restore = withStorage(storage)
  try {
    mode.writeMode('page')
    assert.equal(storage.getItem(mode.MODE_KEY), 'page')
    mode.writeMode('terminal')
    assert.equal(storage.getItem(mode.MODE_KEY), 'terminal')
  } finally {
    restore()
  }
})

test('mode helpers survive unavailable or throwing storage', () => {
  const restore = withStorage({
    getItem() {
      throw new Error('denied')
    },
    setItem() {
      throw new Error('denied')
    },
  })
  try {
    assert.equal(mode.readMode(), null)
    assert.doesNotThrow(() => mode.writeMode('page'))
  } finally {
    restore()
  }
})

test('there is no route-redirect script any more: / is always the plain site', () => {
  assert.equal('MODE_REDIRECT_SCRIPT' in mode, false)
})
