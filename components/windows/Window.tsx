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
/** How much of the title bar must stay on screen to remain draggable. */
const HANDLE = 120

/**
 * Centres the window in the viewport.
 *
 * Computed as the initial state rather than in an effect: the geometry is
 * needed for the very first paint, and setting it afterwards would either
 * flash at the wrong position or cost a cascading render.
 */
function centred(): Geometry {
  if (typeof window === 'undefined') {
    return { x: 0, y: TOP_MARGIN, width: 900, height: 600 }
  }
  const width = Math.min(MAX_WIDTH, Math.round(window.innerWidth * WIDTH_RATIO))
  const height = Math.min(MAX_HEIGHT, Math.round(window.innerHeight * HEIGHT_RATIO))
  return {
    x: Math.round((window.innerWidth - width) / 2),
    y: Math.round((window.innerHeight - height) / 2),
    width,
    height,
  }
}

function clampToViewport(geometry: Geometry): Geometry {
  return {
    ...geometry,
    // The window may hang off an edge, but never far enough to take its own
    // drag handle with it.
    x: Math.min(Math.max(geometry.x, HANDLE - geometry.width), window.innerWidth - HANDLE),
    y: Math.min(Math.max(geometry.y, TOP_MARGIN), window.innerHeight - 40),
  }
}

export function Window({ title, subtitle, onClose, children }: WindowProps) {
  const [geometry, setGeometry] = useState<Geometry>(centred)
  const [dragging, setDragging] = useState(false)
  /** Pointer offset within the title bar when the drag began. */
  const grab = useRef({ x: 0, y: 0 })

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
    const onResize = () => setGeometry(clampToViewport)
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
      className={styles.frame}
      role="dialog"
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
