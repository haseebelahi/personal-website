import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { MODE_REDIRECT_SCRIPT } from '@/lib/mode'
import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css'

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

// Prose face for the plain site: one variable file, latin subset only.
const sans = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'haseeb — engineer',
    template: '%s — haseeb',
  },
  description:
    'Personal site of Haseeb Elahi, engineer in Singapore. Runs as a shell: type a command.',
  metadataBase: new URL('https://haseeb.sh'),
  openGraph: {
    type: 'website',
    siteName: 'haseeb.sh',
    title: 'haseeb — engineer',
    description: 'A personal site you explore with a shell. Try `ls`.',
  },
  twitter: { card: 'summary_large_image' },
}

export const viewport: Viewport = {
  themeColor: '#0d0d0e',
  colorScheme: 'dark light',
  width: 'device-width',
  initialScale: 1,
  // The terminal manages its own layout; zooming the shell breaks the grid.
  maximumScale: 1,
}

/**
 * Applies the persisted theme before first paint so switching themes does not
 * flash the default palette on reload. Kept deliberately tiny and dependency
 * free — it runs before React hydrates.
 */
const THEME_BOOTSTRAP = `
try {
  var t = localStorage.getItem('haseeb:theme');
  if (t === 'light' || t === 'dark' || t === 'retro') {
    document.documentElement.dataset.theme = t;
  }
} catch (e) {}
`

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    // The bootstrap script below rewrites `data-theme` before React
    // hydrates, so the server-rendered value legitimately differs from the
    // client's. Suppressing the warning here is the sanctioned fix; the
    // attribute is the only thing that differs.
    <html
      lang="en"
      data-theme="dark"
      className={`${mono.variable} ${sans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <script dangerouslySetInnerHTML={{ __html: MODE_REDIRECT_SCRIPT }} />
      </head>
      <body>
        {children}
        {/* Cookieless and no-op outside Vercel, so it stays quiet in dev. */}
        <Analytics />
      </body>
    </html>
  )
}
