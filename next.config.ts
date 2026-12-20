import path from 'node:path'
import type { NextConfig } from 'next'

/**
 * Report-only CSP. Every origin here has a reason:
 *  - 'self' + 'unsafe-inline' script: Next.js RSC/hydration payload and the
 *    pre-paint theme/mode scripts in app/layout.tsx are inline; the site has no
 *    third-party script host except Turnstile below.
 *  - challenges.cloudflare.com: Turnstile widget script, iframe and network.
 *  - style 'unsafe-inline': Next and Monaco set inline styles.
 *  - worker-src blob:: Monaco creates its workers from blob URLs.
 *  - img data: blob:: inline SVG/favicons and editor assets.
 *  - frame-ancestors 'none': no framing, same intent as X-Frame-Options DENY.
 * No `upgrade-insecure-requests`: browsers warn about it in a report-only
 * policy on every page load.
 * Vercel Analytics is served first-party from /_vercel/insights (self).
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // next/image serves AVIF where the browser accepts it, WebP otherwise.
  images: { formats: ['image/avif', 'image/webp'] },
  // Dev only: hosts other than localhost (a phone on the LAN or Tailscale)
  // are blocked from dev assets, so the page renders but never hydrates.
  // Comma-separated in ALLOWED_DEV_ORIGINS; ignored by `next build`.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  turbopack: {
    // Pin the workspace root. Without this, Turbopack walks up past the repo
    // and picks up an unrelated lockfile in the home directory.
    root: path.resolve(import.meta.dirname),
  },
  async redirects() {
    return [
      // The plain site now lives at `/`; the old URL is permanent.
      { source: '/home', destination: '/', permanent: true },
      // Old terminal command deep links: `/?c=…` → `/terminal?c=…` (query preserved).
      {
        source: '/',
        has: [{ type: 'query', key: 'c' }],
        destination: '/terminal',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          { key: 'Content-Security-Policy-Report-Only', value: CSP },
        ],
      },
    ]
  },
}

export default nextConfig
