'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import type { NavItem } from '@/lib/content'

import { ChatPanel } from './ChatPanel'
import { enterTerminal, hasTriedTerminal, TRIED_EVENT } from './terminal'
import { TerminalHint } from './TerminalHint'
import styles from './SiteShell.module.css'

/**
 * Chrome for the plain site: header navigation, a prominent switch to the
 * terminal at `/terminal`, and the assistant panel.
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
  const navRef = useRef<HTMLElement>(null)
  const terminalRef = useRef<HTMLButtonElement>(null)
  // Edge fades on the scrollable nav: a quiet cue that there is more to the
  // right (or left) when the header cannot fit every link.
  const [navFade, setNavFade] = useState({ left: false, right: false })
  // Accent dot on the terminal switch until the visitor has opened the shell
  // at least once. Starts "tried" so SSR renders no dot and there is no flash.
  const [tried, setTried] = useState(true)

  const updateNavFade = useCallback(() => {
    const el = navRef.current
    if (!el) return
    const left = el.scrollLeft > 2
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
    setNavFade((previous) =>
      previous.left === left && previous.right === right ? previous : { left, right },
    )
  }, [])

  useEffect(() => {
    const el = navRef.current
    if (!el) return
    updateNavFade()
    el.addEventListener('scroll', updateNavFade, { passive: true })
    const observer = new ResizeObserver(updateNavFade)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', updateNavFade)
      observer.disconnect()
    }
  }, [updateNavFade])

  useEffect(() => {
    updateNavFade()
  }, [pathname, updateNavFade])

  useEffect(() => {
    const refresh = () => setTried(hasTriedTerminal())
    refresh()
    window.addEventListener(TRIED_EVENT, refresh)
    window.addEventListener('storage', refresh)
    return () => {
      window.removeEventListener(TRIED_EVENT, refresh)
      window.removeEventListener('storage', refresh)
    }
  }, [])

  const toTerminal = useCallback(() => {
    // Remember the choice and mark the terminal as tried.
    enterTerminal()
    router.push('/terminal')
  }, [router])

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand}>
            haseeb
          </Link>

          <nav
            ref={navRef}
            className={styles.nav}
            aria-label="Primary"
            data-fade-left={navFade.left || undefined}
            data-fade-right={navFade.right || undefined}
          >
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={styles.navLink}
                aria-current={
                  pathname === item.href || pathname.startsWith(`${item.href}/`)
                    ? 'page'
                    : undefined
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
            <div className={styles.terminalAnchor}>
              <button
                ref={terminalRef}
                type="button"
                className={styles.terminalSwitch}
                onClick={toTerminal}
                title="This site is also a working shell"
                aria-label="Open the terminal"
              >
                <span className={styles.terminalGlyph} aria-hidden>
                  &gt;_
                </span>
                <span className={styles.terminalLabel}>Open terminal</span>
                {!tried ? <span className={styles.terminalDot} aria-hidden="true" /> : null}
              </button>
              <TerminalHint triggerRef={terminalRef} />
            </div>
          </div>
        </div>
      </header>

      <main className={styles.main}>{children}</main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>Haseeb Elahi</span>
          <button type="button" className={styles.footerLink} onClick={toTerminal}>
            this site is also a terminal — try it
          </button>
        </div>
      </footer>

      {chatOpen ? <ChatPanel onClose={() => setChatOpen(false)} /> : null}
    </div>
  )
}
