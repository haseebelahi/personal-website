'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import styles from './Window.module.css'

/**
 * A window that is either docked beside the terminal (a real two-pane split
 * on wide screens) or an overlay floating over it on narrower desktops.
 *
 * Docked windows are fixed in layout: no drag, same top/bottom edges as the
 * terminal frame. Overlays keep the draggable, centred behaviour. Both are
 * closed with Esc or the close button, and focus is moved into the dialog on
 * open.
 */

interface WindowProps {
  title: string
  subtitle?: string
  placement?: 'center' | 'dock-right'
  /** Renders a ☰ explorer toggle in the title bar when given. */
  explorerOpen?: boolean
  onToggleExplorer?: () => void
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
const OVERLAY_WIDTH_RATIO = 0.86
const OVERLAY_HEIGHT_RATIO = 0.82
const MAX_WIDTH = 1100
const MAX_HEIGHT = 760
const MARGIN = 16
/**
 * Matches Terminal.module.css: 16px margins + 600px terminal + 16px gap +
 * 560px editor. Below this the editor opens as a centred overlay instead.
 */
const DOCK_MIN_VIEWPORT = 1208
const DOCK_QUERY = `(min-width: ${DOCK_MIN_VIEWPORT}px)`

/**
 * Overlay geometry, computed as the initial state rather than in an effect:
 * it is needed for the very first paint, and setting it afterwards would
 * either flash at the wrong position or cost a cascading render. Docked
 * windows are positioned by CSS instead (see Window.module.css `.docked`).
 */
function geometryFor(placement: WindowProps['placement']): Geometry {
  if (typeof window === 'undefined') {
    return { x: 0, y: MARGIN, width: 900, height: 600 }
  }
  const vw = window.innerWidth
  const vh = window.innerHeight

  if (placement === 'dock-right' || placement === 'center') {
    // Overlay mode: large and centred, so it reads as a focused editor with
    // an easy way back to the conversation behind it.
    const width = Math.min(MAX_WIDTH, Math.round(vw * OVERLAY_WIDTH_RATIO))
    const height = Math.min(MAX_HEIGHT, Math.round(vh * OVERLAY_HEIGHT_RATIO))
    return {
      x: Math.round((vw - width) / 2),
      y: Math.round((vh - height) / 2),
      width,
      height,
    }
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

function readWide(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(DOCK_QUERY).matches
}

export function Window({
  title,
  subtitle,
  placement,
  explorerOpen,
  onToggleExplorer,
  onClose,
  children,
}: WindowProps) {
  const [wide, setWide] = useState(readWide)
  const [geometry, setGeometry] = useState<Geometry>(() => geometryFor(placement))
  const [dragging, setDragging] = useState(false)
  /** Pointer offset within the title bar when the drag began. */
  const grab = useRef({ x: 0, y: 0 })
  const frameRef = useRef<HTMLDivElement>(null)
  const previousPlacement = useRef(placement)

  const docked = placement === 'dock-right' && wide

  useEffect(() => {
    const query = window.matchMedia(DOCK_QUERY)
    const onChange = () => {
      setWide(query.matches)
      if (!query.matches) setGeometry(geometryFor(placement))
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [placement])

  useEffect(() => {
    if (previousPlacement.current === placement) return
    previousPlacement.current = placement
    setGeometry(geometryFor(placement))
  }, [placement])

  // Move focus into the dialog when it opens; Esc closes and the terminal
  // restores focus to its prompt via onClose. A child that already claimed
  // focus on mount (Monaco in the Source tab) keeps it.
  useEffect(() => {
    const frame = frameRef.current
    if (frame && !frame.contains(document.activeElement)) frame.focus()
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

  // Keep an overlay window reachable if the viewport shrinks under it.
  useEffect(() => {
    if (docked) return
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
  }, [docked])

  const onPointerDown = useCallback(
    (event: React.PointerEvent) => {
      if (docked) return
      // Ignore drags that start on a button.
      if ((event.target as HTMLElement).closest('button')) return
      event.currentTarget.setPointerCapture(event.pointerId)
      grab.current = { x: event.clientX - geometry.x, y: event.clientY - geometry.y }
      setDragging(true)
    },
    [docked, geometry.x, geometry.y],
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

  const style: React.CSSProperties | undefined = docked
    ? undefined
    : {
        left: geometry.x,
        top: geometry.y,
        width: geometry.width,
        height: geometry.height,
      }

  return (
    <div
      ref={frameRef}
      tabIndex={-1}
      className={`${styles.frame} ${docked ? styles.docked : ''}`}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      data-docked={docked || undefined}
      style={style}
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
        {onToggleExplorer ? (
          <button
            type="button"
            className={styles.explorerButton}
            onClick={onToggleExplorer}
            aria-label="Toggle Explorer"
            aria-expanded={Boolean(explorerOpen)}
            title="Explorer"
          >
            ☰
          </button>
        ) : null}
        <span className={styles.title}>
          {title}
          {subtitle ? <span className={styles.subtitle}> — {subtitle}</span> : null}
        </span>
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  )
}
