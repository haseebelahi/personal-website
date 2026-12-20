/**
 * Generates the ASCII portrait used by `neofetch` from public/haseeb.jpg.
 *
 *   node scripts/generate-portrait.mjs
 *
 * Writes lib/shell/portrait.ts (commit the result; nothing runs at runtime).
 * 24 columns × 14 rows: 24 columns leaves room for the info block beside it in
 * the terminal frame (30 wrapped), and the split renders at line-height 1.05,
 * so 24×14 cells is almost exactly a square crop. Dark-to-bright ramp tuned
 * for the dark terminal background.
 * sharp is already present as Next's optional image dependency.
 */

import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const sharp = require('sharp')

const ROOT = path.resolve(import.meta.dirname, '..')
const SOURCE = path.join(ROOT, 'public/haseeb.jpg')
const TARGET = path.join(ROOT, 'lib/shell/portrait.ts')

const COLS = 25
const ROWS = 14
// Square crop in source pixels (560×560): full head, hair to beard.
const CROP = { left: 40, top: 40, width: 480, height: 480 }
// Levels: the warm dark backdrop sits below `black` (→ space), highlights cap
// at `white`; gamma lifts hair and beard detail out of the shadows.
const BLACK = 35
const WHITE = 195
const GAMMA = 0.72
const SHARPEN = 1.2
const RAMP = ' .:-=+*#%@'

const { data, info } = await sharp(SOURCE)
  .extract(CROP)
  .greyscale()
  .sharpen({ sigma: SHARPEN })
  .resize(COLS, ROWS, { fit: 'fill', kernel: 'lanczos3' })
  .raw()
  .toBuffer({ resolveWithObject: true })

const lines = []
for (let y = 0; y < ROWS; y++) {
  let line = ''
  for (let x = 0; x < COLS; x++) {
    const i = (y * COLS + x) * info.channels
    let t = (data[i] - BLACK) / (WHITE - BLACK)
    t = Math.max(0, Math.min(1, t))
    t = Math.pow(t, GAMMA)
    line += RAMP[Math.round(t * (RAMP.length - 1))]
  }
  lines.push(line)
}

const output = `/**
 * ASCII portrait for \`neofetch\`.
 *
 * Generated from public/haseeb.jpg by scripts/generate-portrait.mjs — do not
 * edit by hand; rerun the script after the photo changes.
 * ${COLS} columns × ${ROWS} rows, ramp dark → bright: \`${RAMP}\`.
 */
export const PORTRAIT: string[] = [
${lines.map((line) => `  ${JSON.stringify(line)},`).join('\n')}
]
`
writeFileSync(TARGET, output)
console.log(`wrote ${path.relative(ROOT, TARGET)} (${COLS}×${ROWS})`)
console.log(lines.join('\n'))
