'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import styles from './Window.module.css'

/**
 * A draggable window floating over the terminal.
 *
 * Deliberately minimal: drag, close, and a real title bar. No resize, no
 * minimise, one window at a time — see SPEC.md A1. The terminal underneath
 * stays live and scrollable.
 */

interface WindowProps {
  title: string
  subtitle?: string
  placement?: 'center' | 'dock-right'
  onClose: () => void
  children: React.ReactNode
}

interface Geometry {
  x: number
  y: number
  width: number
  height: number
}

const WIDTH_RATIO = 0.72
const HEIGHT_RATIO = 0.66
const MAX_WIDTH = 1100
const MAX_HEIGHT = 760
const TOP_MARGIN = 8
/** Dock geometry mirrors the CSS in Terminal.module.css (--dock-w). */
const DOCK_BREAKPOINT = 1280
const DOCK_MIN_WIDTH = 420
const DOCK_MAX_WIDTH = 620
const DOCK_WIDTH_RATIO = 0.34

/**
 * Computed as the initial state rather than in an effect: the geometry is
 * needed for the very first paint, and setting it afterwards would either
 * flash at the wrong position or cost a cascading render.
 *
 * `dock-right` sits beside the terminal's text column on wide screens and
 * shrinks into the top-right corner on narrower desktops, so the chat's latest
 * reply and the composer stay visible.
 */
function geometryFor(placement: WindowProps['placement']): Geometry {
  if (typeof window === 'undefined') {
    return { x: 0, y: TOP_MARGIN, width: 900, height: 600 }
  }
  const vw = window.innerWidth
  const vh = window.innerHeight

  if (placement === 'dock-right') {
    if (vw >= DOCK_BREAKPOINT) {
      const width = Math.min(
        DOCK_MAX_WIDTH,
        Math.max(DOCK_MIN_WIDTH, Math.round(vw * DOCK_WIDTH_RATIO)),
      )
      const height = Math.min(MAX_HEIGHT, Math.max(320, Math.round(vh * 0.72)))
      return {
        x: vw - width - 16,
        y: Math.max(16, Math.round((vh - height) / 2)),
        width,
        height,
      }
    }
    const width = Math.min(520, Math.round(vw * 0.46))
    const height = Math.min(560, Math.round(vh * 0.55))
    return { x: vw - width - 12, y: 12, width, height }
  }

  const width = Math.min(MAX_WIDTH, Math.round(vw * WIDTH_RATIO))
  const height = Math.min(MAX_HEIGHT, Math.round(vh * HEIGHT_RATIO))
  return {
    x: Math.round((vw - width) / 2),
    y: Math.round((vh - height) / 2),
    width,
    height,
  }
}

/** Keeps the whole title bar — and its close button — inside the viewport. */
function clampToViewport(geometry: Geometry): Geometry {
  const maxX = Math.max(0, window.innerWidth - geometry.width)
  const maxY = Math.max(0, window.innerHeight - 40)
  return {
    ...geometry,
    x: Math.min(Math.max(geometry.x, 0), maxX),
    y: Math.min(Math.max(geometry.y, 0), maxY),
  }
}

export function Window({ title, subtitle, placement, onClose, children }: WindowProps) {
  const [geometry, setGeometry] = useState<Geometry>(() => geometryFor(placement))
  const [dragging, setDragging] = useState(false)
  /** Pointer offset within the title bar when the drag began. */
  const grab = useRef({ x: 0, y: 0 })
  const frameRef = useRef<HTMLDivElement>(null)
  const previousPlacement = useRef(placement)

  useEffect(() => {
    if (previousPlacement.current === placement) return
    previousPlacement.current = placement
    setGeometry(geometryFor(placement))
  }, [placement])

  // Move focus into the dialog when it opens; Esc closes and the terminal
  // restores focus to its prompt via onClose.
  useEffect(() => {
    frameRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  // Keep the window reachable if the viewport shrinks under it.
  useEffect(() => {
    const onResize = () =>
      setGeometry((current) =>
        clampToViewport({
          ...current,
          width: Math.min(current.width, window.innerWidth),
          height: Math.min(current.height, window.innerHeight),
        }),
      )
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      // Ignore drags that start on the close button.
      if ((event.target as HTMLElement).closest('button')) return
      event.currentTarget.setPointerCapture(event.pointerId)
      grab.current = { x: event.clientX - geometry.x, y: event.clientY - geometry.y }
      setDragging(true)
    },
    [geometry.x, geometry.y],
  )

  const onPointerMove = useCallback(
    (event: React.PointerEvent) => {
      if (!dragging) return
      const x = event.clientX - grab.current.x
      const y = event.clientY - grab.current.y
      setGeometry((current) => clampToViewport({ ...current, x, y }))
    },
    [dragging],
  )

  const endDrag = useCallback((event: React.PointerEvent) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDragging(false)
  }, [])

  return (
    <div
      ref={frameRef}
      tabIndex={-1}
      className={styles.frame}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      style={{
        left: geometry.x,
        top: geometry.y,
        width: geometry.width,
        height: geometry.height,
      }}
    >
      <div
        className={styles.titlebar}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        data-dragging={dragging || undefined}
      >
        <button
          type="button"
          className={styles.close}
          onClick={onClose}
          aria-label={`Close ${title}`}
          title="Close (Esc)"
        >
          <span className={styles.closeDot} />
        </button>
        <span className={styles.dots} aria-hidden>
          <i />
          <i />
        </span>
        <span className={styles.title}>
          {title}
          {subtitle ? <span className={styles.subtitle}> — {subtitle}</span> : null}
        </span>
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  )
}
