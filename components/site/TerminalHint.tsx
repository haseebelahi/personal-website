'use client'

import { track } from '@vercel/analytics'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'

import { readMode } from '@/lib/mode'

import { enterTerminal, hasSeenTerminalHint, markTerminalHintSeen } from './terminal'
import styles from './TerminalHint.module.css'
import { TerminalDemo } from './TerminalTeaser'

/**
 * One-time, non-modal hint under the header's terminal switch: the plain site
 * also works as a shell. Shows once per visitor, ~1.5s after landing, and
 * never for someone who explicitly picked the plain mode from the terminal.
 *
 * On phones it waits until the visitor has scrolled past the hero (or about a
 * screen down on pages without one) so it never covers the first thing they
 * read, and it appears as a bottom sheet (portalled to <body> so it is fixed
 * to the viewport, not to the blurred header).
 *
 * It deliberately does not take focus when it appears; it only returns focus
 * to the trigger if the visitor had already tabbed into it.
 */

const SHOW_DELAY_MS = 1500
/** Narrow-viewport pages without a marked hero: wait until roughly one screen down. */
const MOBILE_SCROLL_OFFSET = 72
const HEADER_HEIGHT = 56

type DismissReason = 'close' | 'later' | 'esc' | 'outside'

export function TerminalHint({
  triggerRef,
}: {
  triggerRef: RefObject<HTMLButtonElement | null>
}) {
  const pathname = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [mobile, setMobile] = useState(false)
  const [timeReady, setTimeReady] = useState(false)
  const [pastHero, setPastHero] = useState(false)
  const [shownOnPath, setShownOnPath] = useState(pathname)
  const popoverRef = useRef<HTMLDivElement>(null)
  const titleId = useId()

  // Navigating away closes it quietly (render-phase adjustment, so it is gone
  // in the same commit as the new page rather than one paint later).
  if (shownOnPath !== pathname) {
    setShownOnPath(pathname)
    if (open) setOpen(false)
  }

  // Track the mobile breakpoint so the compact variant drops the demo (and
  // its timers). CSS hides the slot on first paint to avoid a flash.
  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)')
    const apply = () => setMobile(query.matches)
    apply()
    query.addEventListener('change', apply)
    return () => query.removeEventListener('change', apply)
  }, [])

  // Never sooner than ~1.5s after landing. On wide screens this is the only
  // trigger; on phones it just unlocks the scroll trigger below.
  useEffect(() => {
    if (pathname === '/') return
    const timer = window.setTimeout(() => setTimeReady(true), SHOW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [pathname])

  // Phones only: wait until the hero has scrolled past the sticky header. On
  // pages without a hero, roughly one viewport height of scrolling will do.
  useEffect(() => {
    if (!mobile || pathname === '/' || open) return

    const hero = document.querySelector<HTMLElement>('[data-terminal-hint-hero]')
    if (hero && typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        ([entry]) => {
          const rootTop = entry.rootBounds?.top ?? 0
          setPastHero(!entry.isIntersecting && entry.boundingClientRect.bottom <= rootTop)
        },
        { rootMargin: `-${HEADER_HEIGHT}px 0px 0px 0px` },
      )
      observer.observe(hero)
      return () => observer.disconnect()
    }

    const update = () =>
      setPastHero(window.scrollY >= window.innerHeight - MOBILE_SCROLL_OFFSET)
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [mobile, pathname, open])

  // Show once when the viewport's trigger is satisfied.
  useEffect(() => {
    if (pathname === '/') return
    if (!timeReady) return
    if (mobile && !pastHero) return
    if (hasSeenTerminalHint()) return
    // An explicit 'page' choice came from the terminal — they already know.
    if (readMode() === 'page') return

    // Deferred a tick so state updates are not synchronous inside the effect.
    const timer = window.setTimeout(() => {
      if (hasSeenTerminalHint() || readMode() === 'page') return
      // Marked seen as soon as it appears, so a reload does not repeat it.
      markTerminalHintSeen()
      setOpen(true)
      track('terminal_hint_shown', { trigger: mobile ? 'scroll' : 'timer' })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [pathname, timeReady, mobile, pastHero])

  const dismiss = useCallback(
    (how: DismissReason, restoreFocus: boolean) => {
      const hadFocus = popoverRef.current?.contains(document.activeElement) ?? false
      setOpen(false)
      track('terminal_hint_dismiss', { how })
      if (restoreFocus && hadFocus) triggerRef.current?.focus()
    },
    [triggerRef],
  )

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss('esc', true)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (popoverRef.current?.contains(target)) return
      if (triggerRef.current?.contains(target)) return
      dismiss('outside', false)
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open, dismiss, triggerRef])

  const openTerminal = () => {
    track('terminal_hint_open')
    enterTerminal()
    setOpen(false)
    router.push('/')
  }

  if (!open) return null

  const popover = (
    <div
      ref={popoverRef}
      className={styles.popover}
      role="dialog"
      aria-modal="false"
      aria-labelledby={titleId}
    >
      <span className={styles.caret} aria-hidden="true" />
      <div className={styles.header}>
        <h2 id={titleId} className={styles.title}>
          This site is also a terminal
        </h2>
        <button
          type="button"
          className={styles.close}
          onClick={() => dismiss('close', true)}
          aria-label="Close"
        >
          ✕
        </button>
      </div>
      <p className={styles.body}>
        Type <code>ls</code>, <code>cat about.md</code>, or ask Claude — the same content, as a
        shell.
      </p>
      {!mobile ? <TerminalDemo compact /> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.open} onClick={openTerminal}>
          <span aria-hidden>❯</span> Open the terminal
        </button>
        <button type="button" className={styles.later} onClick={() => dismiss('later', true)}>
          Maybe later
        </button>
      </div>
    </div>
  )

  // On phones the card is a fixed bottom sheet; a portal keeps it out of the
  // header's backdrop-filter containing block.
  if (mobile) return createPortal(popover, document.body)
  return popover
}
