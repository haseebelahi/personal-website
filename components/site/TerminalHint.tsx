'use client'

import { track } from '@vercel/analytics'
import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from 'react'

import { readMode } from '@/lib/mode'

import { enterTerminal, hasSeenTerminalHint, markTerminalHintSeen } from './terminal'
import styles from './TerminalHint.module.css'
import { TerminalDemo } from './TerminalTeaser'

/**
 * One-time, non-modal hint under the header's terminal switch: the plain site
 * also works as a shell. Shows once per visitor, ~1.5s after landing, and
 * never for someone who explicitly picked the plain mode from the terminal.
 *
 * It deliberately does not take focus when it appears; it only returns focus
 * to the trigger if the visitor had already tabbed into it.
 */

const SHOW_DELAY_MS = 1500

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

  // Show once, a beat after landing on any plain page.
  useEffect(() => {
    if (pathname === '/') return
    if (hasSeenTerminalHint()) return
    // An explicit 'page' choice came from the terminal — they already know.
    if (readMode() === 'page') return

    const timer = window.setTimeout(() => {
      if (hasSeenTerminalHint() || readMode() === 'page') return
      // Marked seen as soon as it appears, so a reload does not repeat it.
      markTerminalHintSeen()
      setOpen(true)
      track('terminal_hint_shown')
    }, SHOW_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [pathname])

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

  return (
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
}
