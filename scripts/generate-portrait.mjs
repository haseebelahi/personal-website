/**
 * Generates the Braille portrait used by `neofetch` and the site's Portrait
 * component from scripts/portrait-source.webp.
 *
 *   node scripts/generate-portrait.mjs
 *
 * Writes lib/shell/portrait.ts (commit the result; nothing runs at runtime).
 * Exports PORTRAIT (light dots for dark/retro themes) and PORTRAIT_INK
 * (inverted: dark-feature dots for the light theme).
 *
 * `portrait-source.webp` is the approved photo toned over the dark studio
 * backdrop with its background removed (alpha), cropped tight to head and
 * shoulders. Keeping the keyed crop here makes this script reproducible from
 * the repo alone — public/haseeb.jpg has the backdrop baked in.
 *
 * 28 columns × 22 rows: each Braille cell (U+2800–U+28FF) packs 2×4 dots, so
 * the art is a 56×88-dot bitmap, dithered with Atkinson error diffusion on a
 * contrast-stretched, sharpened grayscale crop. Transparent pixels produce
 * no dots, so the backdrop is empty rather than noise.
 *
 * The inverted variant lights dots where the photo is dark (hair, beard,
 * glasses) and leaves skin mostly empty, so it reads as ink on paper. Alpha
 * is preserved as a hard mask and transparent pixels stay empty.
 *
 * The dot grid is NOT square in the rendering font: horizontal pitch is
 * 0.35em per dot column (advance 0.7em / 2) while vertical pitch is 0.25em
 * per dot row (line-height 1em / 4), so the font's dot cell is 0.35 × 0.25em.
 * At 28 columns the art is 19.6em wide; the 300×343 source wants 19.6 × 343/300
 * = 22.4em tall → 22 rows (22em, aspect 1.122). The source is resampled to
 * 56×88 with fit:'fill' so each dot samples a non-square region.
 *
 * Glyphs: JetBrains Mono has no Braille glyphs; browsers fall back to the
 * system Braille face, whose 256 patterns all share one advance (9.57px at
 * 14px on macOS). output.module.css scales the split art to 12.4px so the
 * cell is ~8.48px — essentially the terminal's 8.4px mono cell — and 28
 * columns sit beside the info block at the 722px terminal width.
 *
 * sharp is already present as Next's optional image dependency.
 */

import { writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const sharp = require('sharp')

const ROOT = path.resolve(import.meta.dirname, '..')
const SOURCE = path.join(ROOT, 'scripts/portrait-source.webp')
const TARGET = path.join(ROOT, 'lib/shell/portrait.ts')

const COLS = 28
const ROWS = 22
// Levels: backdrop alpha is 0 → black → no dots; hair sits just above the
// black point; highlights cap at white. Gamma opens the midtones.
const BLACK = 36
const WHITE = 162
const GAMMA = 0.66
const SHARPEN = 2.0

// Ink-on-paper levels for the inverted luminance. Black point rejects most
// of the bright skin; white point saturates hair/beard; a low gamma keeps
// dark masses dense while skin gets only light dither shading. The inverted
// art is sharpened more gently so it does not turn skin edges into noise.
const INK_BLACK = 136
const INK_WHITE = 186
const INK_GAMMA = 0.35
const INK_SHARPEN = 0.4

// Braille dot bit for (dx ∈ 0..1, dy ∈ 0..3) inside one cell.
const BITS = [
  [0, 0, 0x01],
  [0, 1, 0x02],
  [0, 2, 0x04],
  [1, 0, 0x08],
  [1, 1, 0x10],
  [1, 2, 0x20],
  [0, 3, 0x40],
  [1, 3, 0x80],
]

const DOT_W = COLS * 2
const DOT_H = ROWS * 4

const { data, info } = await sharp(SOURCE).raw().toBuffer({ resolveWithObject: true })
const W = info.width
const H = info.height
const C = info.channels
if (C !== 4) throw new Error(`expected RGBA portrait source, got ${C} channels`)

// Premultiply luminance by alpha, so the removed background is pure black.
const gray = Buffer.alloc(W * H)
const inkGray = Buffer.alloc(W * H)
const alphaBuf = Buffer.alloc(W * H)
for (let i = 0; i < W * H; i++) {
  const r = data[i * C]
  const g = data[i * C + 1]
  const b = data[i * C + 2]
  const a = data[i * C + 3] / 255
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  gray[i] = Math.round(lum * a)
  // Inverted: dark features become bright dots. Transparent pixels stay black
  // and the resized alpha below masks the whole outside so no dots can appear.
  inkGray[i] = Math.round((255 - lum) * a)
  alphaBuf[i] = Math.round(a * 255)
}

const dotFilter = (channel, sigma = SHARPEN) =>
  sharp(channel, { raw: { width: W, height: H, channels: 1 } })
    .sharpen({ sigma })
    .resize(DOT_W, DOT_H, { fit: 'fill', kernel: 'lanczos3' })
    .raw()
    .toBuffer({ resolveWithObject: true })

const { data: small, info: sinfo } = await dotFilter(gray)
const { data: inkSmall, info: iinfo } = await dotFilter(inkGray, INK_SHARPEN)
const { data: maskSmall, info: minfo } = await sharp(alphaBuf, {
  raw: { width: W, height: H, channels: 1 },
})
  .resize(DOT_W, DOT_H, { fit: 'fill', kernel: 'lanczos3' })
  .raw()
  .toBuffer({ resolveWithObject: true })

const channels = sinfo.channels
const buf = new Float32Array(DOT_W * DOT_H)
const inkBuf = new Float32Array(DOT_W * DOT_H)
const mask = new Uint8Array(DOT_W * DOT_H)
for (let y = 0; y < DOT_H; y++) {
  for (let x = 0; x < DOT_W; x++) {
    const i = y * DOT_W + x
    const L = small[i * channels]
    let t = (L - BLACK) / (WHITE - BLACK)
    t = Math.max(0, Math.min(1, t))
    buf[i] = Math.pow(t, GAMMA)

    const IL = inkSmall[i * iinfo.channels]
    let it = (IL - INK_BLACK) / (INK_WHITE - INK_BLACK)
    it = Math.max(0, Math.min(1, it))
    const alpha = maskSmall[i * minfo.channels]
    mask[i] = alpha >= 128 ? 1 : 0
    inkBuf[i] = Math.pow(it, INK_GAMMA) * (alpha / 255)
  }
}

// Atkinson error diffusion: 6/8 of the error spread to neighbours — higher
// contrast and less grain than Floyd–Steinberg at this dot resolution.
function dither(field, keep) {
  const on = new Uint8Array(DOT_W * DOT_H)
  const at = (x, y) => (x < 0 || y < 0 || x >= DOT_W || y >= DOT_H ? -1 : y * DOT_W + x)
  for (let y = 0; y < DOT_H; y++) {
    for (let x = 0; x < DOT_W; x++) {
      const i = y * DOT_W + x
      if (keep && !keep[i]) continue
      const out = field[i] >= 0.5 ? 1 : 0
      on[i] = out
      const e = (field[i] - out) / 8
      if (e === 0) continue
      for (const [dx, dy] of [
        [1, 0],
        [2, 0],
        [-1, 1],
        [0, 1],
        [1, 1],
        [0, 2],
      ]) {
        const j = at(x + dx, y + dy)
        if (j >= 0 && (!keep || keep[j])) field[j] += e
      }
    }
  }
  return on
}

function toLines(on) {
  const lines = []
  for (let cy = 0; cy < ROWS; cy++) {
    let line = ''
    for (let cx = 0; cx < COLS; cx++) {
      let code = 0x2800
      for (const [dx, dy, bit] of BITS) {
        if (on[(cy * 4 + dy) * DOT_W + cx * 2 + dx]) code |= bit
      }
      line += String.fromCodePoint(code)
    }
    lines.push(line)
  }
  return lines
}

const lines = toLines(dither(buf))
const inkLines = toLines(dither(inkBuf, mask))

const output = `/**
 * Braille portrait for \`neofetch\`.
 *
 * Generated from scripts/portrait-source.webp by scripts/generate-portrait.mjs
 * — do not edit by hand; rerun the script after the photo or crop changes.
 * ${COLS} columns × ${ROWS} rows (${DOT_W}×${DOT_H} dots), Atkinson-dithered.
 */
export const PORTRAIT: string[] = [
${lines.map((line) => `  ${JSON.stringify(line)},`).join('\n')}
]

/** Inverted variant for the light theme: dots where the photo is dark. */
export const PORTRAIT_INK: string[] = [
${inkLines.map((line) => `  ${JSON.stringify(line)},`).join('\n')}
]
`
writeFileSync(TARGET, output)
console.log(`wrote ${path.relative(ROOT, TARGET)} (${COLS}×${ROWS})`)
console.log(lines.join('\n'))
console.log('\n--- ink ---\n')
console.log(inkLines.join('\n'))
