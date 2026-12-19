import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ImageResponse } from 'next/og'

export const alt = 'Haseeb Elahi — Senior Staff Engineer'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** JetBrains-like terminal card: near-black, off-white, Claude orange. */
export default async function Image() {
  // Geist ships inside next/og, so the image needs no network or extra asset.
  let geist: Buffer | null = null
  try {
    geist = await readFile(
      path.join(
        process.cwd(),
        'node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf',
      ),
    )
  } catch {
    // Fall back to ImageResponse's built-in font.
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0d0d0e',
          color: '#e8e6e3',
          padding: '64px 72px',
          fontFamily: 'Geist, monospace',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            border: '2px solid #2a2a31',
            borderRadius: 14,
            background: '#16161a',
            padding: '20px 28px',
            fontSize: 30,
            letterSpacing: '0.04em',
          }}
        >
          <div style={{ display: 'flex', gap: 12 }}>
            <span style={{ width: 16, height: 16, borderRadius: 8, background: '#3d3d47' }} />
            <span style={{ width: 16, height: 16, borderRadius: 8, background: '#3d3d47' }} />
            <span style={{ width: 16, height: 16, borderRadius: 8, background: '#d97757' }} />
          </div>
          <span style={{ color: '#a09d97' }}>~/about.md</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', fontSize: 34, letterSpacing: '0.02em' }}>
            <span style={{ color: '#d97757' }}>haseeb@web</span>
            <span style={{ color: '#a09d97' }}>&nbsp;~&nbsp;$&nbsp;</span>
            <span style={{ color: '#e8e6e3' }}>whoami</span>
          </div>
          <div
            style={{
              fontSize: 104,
              letterSpacing: '-0.02em',
              lineHeight: 1.05,
              color: '#e8e6e3',
            }}
          >
            Haseeb Elahi
          </div>
          <div style={{ fontSize: 40, color: '#a09d97', letterSpacing: '0.01em' }}>
            Senior Staff Engineer · Lahore, Pakistan
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: '2px solid #2a2a31',
            paddingTop: 24,
            fontSize: 28,
            letterSpacing: '0.04em',
          }}
        >
          <span style={{ color: '#d97757' }}>haseebelahi.dev</span>
          <span style={{ color: '#a09d97' }}>Type a command. Try `ls`.</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: geist
        ? [{ name: 'Geist', data: geist, style: 'normal', weight: 400 }]
        : undefined,
    },
  )
}
