/**
 * Bundle budget check. Run after `next build`.
 *
 * Two things can regress silently and both hurt: the initial payload creeping
 * up, and Monaco ending up in it. Monaco is 650KB gzipped — larger than
 * everything else combined — so the whole point of the dynamic import is that
 * a visitor who never runs `code` never downloads it.
 *
 * `/` is the plain site and should stay small; `/terminal` carries the shell.
 * Both are checked against the same budget, and neither may include Monaco
 * eagerly.
 */

import { gzipSync } from 'node:zlib'
import { readFileSync, statSync, existsSync, readdirSync } from 'node:fs'
import path from 'node:path'

const INITIAL_BUDGET_KB = 260
const APP_DIR = '.next/server/app'
const STATIC_CHUNKS = '.next/static/chunks'

/** route label → prerendered HTML file in `.next/server/app`. */
const ROUTES = [
  ['/', 'index.html'],
  ['/terminal', 'terminal.html'],
]

if (!existsSync(APP_DIR)) {
  console.error('[budget] no build found — run `npm run build` first')
  process.exit(1)
}

// Monaco identifies itself in its own bundle; find whichever chunk carries it.
const monacoChunks = readdirSync(STATIC_CHUNKS)
  .filter((name) => name.endsWith('.js'))
  .filter((name) => readFileSync(path.join(STATIC_CHUNKS, name), 'latin1').includes('monaco'))

let failed = false
const allInitial = new Set()

for (const [route, file] of ROUTES) {
  const htmlPath = path.join(APP_DIR, file)
  if (!existsSync(htmlPath)) {
    console.error(`[budget] FAIL: no prerendered HTML for ${route} (${htmlPath})`)
    failed = true
    continue
  }

  const html = readFileSync(htmlPath, 'utf8')
  const chunks = [...new Set(html.match(/chunks\/[A-Za-z0-9_-]+\.js/g) ?? [])]
  for (const chunk of chunks) allInitial.add(chunk)

  let raw = 0
  let gzipped = 0
  for (const chunk of chunks) {
    const chunkPath = path.join('.next/static', chunk)
    if (!existsSync(chunkPath)) continue
    raw += statSync(chunkPath).size
    gzipped += gzipSync(readFileSync(chunkPath), { level: 6 }).length
  }

  const gzippedKb = Math.round(gzipped / 1024)
  console.log(
    `[budget] initial JS for ${route}: ${chunks.length} chunks, ${Math.round(raw / 1024)} KB raw, ${gzippedKb} KB gzipped (budget ${INITIAL_BUDGET_KB} KB)`,
  )

  if (gzippedKb > INITIAL_BUDGET_KB) {
    console.error(
      `[budget] FAIL: initial payload for ${route} is ${gzippedKb} KB, over the ${INITIAL_BUDGET_KB} KB budget`,
    )
    failed = true
  }

  for (const name of monacoChunks) {
    if (chunks.some((chunk) => chunk.endsWith(name))) {
      console.error(`[budget] FAIL: Monaco is in the initial payload for ${route}`)
      failed = true
    }
  }
}

for (const name of monacoChunks) {
  const inInitial = [...allInitial].some((chunk) => chunk.endsWith(name))
  const sizeKb = Math.round(
    gzipSync(readFileSync(path.join(STATIC_CHUNKS, name)), { level: 6 }).length / 1024,
  )
  console.log(`[budget] monaco chunk ${name}: ${sizeKb} KB gzipped, lazy: ${!inInitial}`)
}

if (monacoChunks.length === 0) {
  console.error('[budget] FAIL: no Monaco chunk found — did the editor import break?')
  failed = true
}

process.exit(failed ? 1 : 0)
