/**
 * Bundle budget check. Run after `next build`.
 *
 * Two things can regress silently and both hurt: the initial payload creeping
 * up, and Monaco ending up in it. Monaco is 650KB gzipped — larger than
 * everything else combined — so the whole point of the dynamic import is that
 * a visitor who never runs `code` never downloads it.
 */

import { gzipSync } from 'node:zlib'
import { readFileSync, statSync, existsSync, readdirSync } from 'node:fs'
import path from 'node:path'

const INITIAL_BUDGET_KB = 260
const APP_DIR = '.next/server/app'
const STATIC_CHUNKS = '.next/static/chunks'

if (!existsSync(APP_DIR)) {
  console.error('[budget] no build found — run `npm run build` first')
  process.exit(1)
}

const html = readFileSync(path.join(APP_DIR, 'index.html'), 'utf8')
const chunks = [...new Set(html.match(/chunks\/[A-Za-z0-9_-]+\.js/g) ?? [])]

let raw = 0
let gzipped = 0
for (const chunk of chunks) {
  const file = path.join('.next/static', chunk)
  if (!existsSync(file)) continue
  raw += statSync(file).size
  gzipped += gzipSync(readFileSync(file), { level: 6 }).length
}

const gzippedKb = Math.round(gzipped / 1024)
console.log(
  `[budget] initial JS for /: ${chunks.length} chunks, ${Math.round(raw / 1024)} KB raw, ${gzippedKb} KB gzipped (budget ${INITIAL_BUDGET_KB} KB)`,
)

// Monaco identifies itself in its own bundle; find whichever chunk carries it.
const monacoChunks = readdirSync(STATIC_CHUNKS)
  .filter((name) => name.endsWith('.js'))
  .filter((name) => readFileSync(path.join(STATIC_CHUNKS, name), 'latin1').includes('monaco'))

let failed = false

if (gzippedKb > INITIAL_BUDGET_KB) {
  console.error(`[budget] FAIL: initial payload is ${gzippedKb} KB, over the ${INITIAL_BUDGET_KB} KB budget`)
  failed = true
}

for (const name of monacoChunks) {
  const inInitial = chunks.some((chunk) => chunk.endsWith(name))
  const sizeKb = Math.round(gzipSync(readFileSync(path.join(STATIC_CHUNKS, name)), { level: 6 }).length / 1024)
  console.log(`[budget] monaco chunk ${name}: ${sizeKb} KB gzipped, lazy: ${!inInitial}`)
  if (inInitial) {
    console.error('[budget] FAIL: Monaco is in the initial payload — the dynamic import has been defeated')
    failed = true
  }
}

if (monacoChunks.length === 0) {
  console.error('[budget] FAIL: no Monaco chunk found — did the editor import break?')
  failed = true
}

process.exit(failed ? 1 : 0)
