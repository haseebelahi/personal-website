/**
 * Generates the raster app icons from the same `>_` geometry as app/icon.svg.
 *
 *   node scripts/generate-icons.mjs
 *
 * Writes app/favicon.ico (16, 32, 48 px, 32-bit BMP entries) and
 * app/apple-icon.png (180×180, opaque). No dependencies: a tiny supersampled
 * rasteriser, a PNG encoder over node:zlib, and an ICO packer.
 *
 * Colours come from app/globals.css (dark theme): --bg #0d0d0e,
 * --border #2a2a31, --accent #d97757. Keep the geometry below in sync with
 * app/icon.svg (viewBox 0 0 64 64).
 */

import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'

const ROOT = path.resolve(import.meta.dirname, '..')

const BG = [0x0d, 0x0d, 0x0e]
const BORDER = [0x2a, 0x2a, 0x31]
const ACCENT = [0xd9, 0x77, 0x57]

const U = 64 // design units
const RADIUS = 14
const INSET = 2
const INNER_RADIUS = 12
const STROKE = 11
const CHEVRON = [
  [14.5, 17],
  [30, 32],
  [14.5, 47],
]
const UNDERSCORE = [
  [37.5, 47],
  [52, 47],
]

// --- Geometry ---------------------------------------------------------------

function sdRoundedRect(x, y, cx, cy, hw, hh, r) {
  const qx = Math.abs(x - cx) - (hw - r)
  const qy = Math.abs(y - cy) - (hh - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

function sdSegment(x, y, [ax, ay], [bx, by]) {
  const vx = bx - ax
  const vy = by - ay
  const wx = x - ax
  const wy = y - ay
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy)))
  return Math.hypot(wx - vx * t, wy - vy * t)
}

const SEGMENTS = [
  [CHEVRON[0], CHEVRON[1]],
  [CHEVRON[1], CHEVRON[2]],
  [UNDERSCORE[0], UNDERSCORE[1]],
]

function inGlyph(x, y) {
  for (const [a, b] of SEGMENTS) {
    if (sdSegment(x, y, a, b) <= STROKE / 2) return true
  }
  return false
}

/** Sample the icon at design-space point (x, y); returns [r,g,b] or null. */
function sample(x, y, { rounded }) {
  if (rounded) {
    if (sdRoundedRect(x, y, U / 2, U / 2, U / 2, U / 2, RADIUS) > 0) return null
  }
  if (inGlyph(x, y)) return ACCENT
  if (rounded) {
    if (sdRoundedRect(x, y, U / 2, U / 2, U / 2 - INSET, U / 2 - INSET, INNER_RADIUS) > 0) {
      return BORDER
    }
  }
  return BG
}

/** Rasterise to straight-alpha RGBA at `size` px with 4×4 supersampling. */
function rasterise(size, { rounded }) {
  const SS = 4
  const out = Buffer.alloc(size * size * 4)
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0
      let g = 0
      let b = 0
      let a = 0
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = ((px + (sx + 0.5) / SS) / size) * U
          const y = ((py + (sy + 0.5) / SS) / size) * U
          const c = sample(x, y, { rounded })
          if (c) {
            r += c[0]
            g += c[1]
            b += c[2]
            a += 255
          }
        }
      }
      const n = SS * SS
      const i = (py * size + px) * 4
      if (a > 0) {
        // Average colour over covered subsamples; alpha is coverage.
        const covered = a / 255
        out[i] = Math.round(r / covered)
        out[i + 1] = Math.round(g / covered)
        out[i + 2] = Math.round(b / covered)
        out[i + 3] = Math.round(a / n)
      }
    }
  }
  return out
}

// --- PNG --------------------------------------------------------------------

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let c = 0xffffffff
  for (let i = 0; i < buffer.length; i++) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

function encodePng(size, rgba) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // colour type RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size)
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1)
    raw[rowStart] = 0 // filter: none
    rgba.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4)
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

// --- ICO (32-bit BMP entries; works everywhere, including old Windows) ------

function encodeIcoEntry(size, rgba) {
  const xor = Buffer.alloc(size * size * 4)
  for (let y = 0; y < size; y++) {
    // BMP rows are bottom-up; pixels are BGRA.
    const srcY = size - 1 - y
    for (let x = 0; x < size; x++) {
      const s = (srcY * size + x) * 4
      const d = (y * size + x) * 4
      xor[d] = rgba[s + 2]
      xor[d + 1] = rgba[s + 1]
      xor[d + 2] = rgba[s]
      xor[d + 3] = rgba[s + 3]
    }
  }
  const andStride = Math.ceil(size / 32) * 4
  const and = Buffer.alloc(andStride * size) // all zero: alpha channel is authoritative

  const header = Buffer.alloc(40)
  header.writeUInt32LE(40, 0)
  header.writeInt32LE(size, 4)
  header.writeInt32LE(size * 2, 8) // XOR + AND masks
  header.writeUInt16LE(1, 12) // planes
  header.writeUInt16LE(32, 14) // bits per pixel
  header.writeUInt32LE(0, 16) // BI_RGB
  header.writeUInt32LE(xor.length + and.length, 20)
  return Buffer.concat([header, xor, and])
}

function encodeIco(images) {
  const entries = images.map(({ size, rgba }) => ({ size, data: encodeIcoEntry(size, rgba) }))
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(entries.length, 4)

  const dir = Buffer.alloc(16 * entries.length)
  let offset = 6 + dir.length
  entries.forEach(({ size, data }, i) => {
    const o = i * 16
    dir[o] = size >= 256 ? 0 : size
    dir[o + 1] = size >= 256 ? 0 : size
    dir[o + 2] = 0 // palette
    dir[o + 3] = 0
    dir.writeUInt16LE(1, o + 4) // planes
    dir.writeUInt16LE(32, o + 6) // bpp
    dir.writeUInt32LE(data.length, o + 8)
    dir.writeUInt32LE(offset, o + 12)
    offset += data.length
  })

  return Buffer.concat([header, dir, ...entries.map((e) => e.data)])
}

// --- Write ------------------------------------------------------------------

const ico = encodeIco(
  [16, 32, 48].map((size) => ({ size, rgba: rasterise(size, { rounded: true }) })),
)
writeFileSync(path.join(ROOT, 'app/favicon.ico'), ico)

const apple = encodePng(180, rasterise(180, { rounded: false }))
writeFileSync(path.join(ROOT, 'app/apple-icon.png'), apple)

console.log(`app/favicon.ico: ${ico.length} bytes (16, 32, 48)`)
console.log(`app/apple-icon.png: ${apple.length} bytes (180×180)`)
