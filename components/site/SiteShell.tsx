'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useState } from 'react'

import type { NavItem } from '@/lib/content'
import { writeMode } from '@/lib/mode'

import { ChatPanel } from './ChatPanel'
import styles from './SiteShell.module.css'

/**
 * Chrome for the plain-page mode: header navigation, the switch back to the
 * terminal, and the assistant panel.
 *
 * Same design tokens as the terminal — one palette, one typeface, and the
 * `theme` command still governs both — so this reads as the same site in a
 * different layout rather than a fallback.
 */
export function SiteShell({
  nav,
  children,
}: {
  nav: NavItem[]
  children: React.ReactNode
}) {
  const [chatOpen, setChatOpen] = useState(false)
  const pathname = usePathname()
  const router = useRouter()

  const toTerminal = useCallback(() => {
    // Remember the choice, so the redirect on `/` stops sending them here.
    writeMode('terminal')
    router.push('/')
  }, [router])

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <Link href="/home" className={styles.brand}>
          haseeb
        </Link>

        <nav className={styles.nav}>
          {nav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={styles.navLink}
              aria-current={
                pathname === item.href || pathname.startsWith(`${item.href}/`) ? 'page' : undefined
              }
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className={styles.actions}>
          <button type="button" className={styles.ask} onClick={() => setChatOpen(true)}>
            <span className={styles.askSigil} aria-hidden>
              ✦
            </span>
            Ask AI
          </button>
          <button
            type="button"
            className={styles.terminalSwitch}
            onClick={toTerminal}
            title="This site is also a working shell"
          >
            <span aria-hidden>❯</span> terminal
          </button>
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        <span>Haseeb Elahi</span>
        <button type="button" className={styles.footerLink} onClick={toTerminal}>
          this site is also a terminal — try it
        </button>
      </footer>

      {chatOpen ? <ChatPanel onClose={() => setChatOpen(false)} /> : null}
    </div>
  )
}
