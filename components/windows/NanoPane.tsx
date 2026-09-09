'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { VFile } from '@/lib/vfs/types'

import styles from './NanoPane.module.css'

/**
 * `nano`, as a pane that takes over the terminal rather than a floating
 * window — the deliberate contrast with `code` (SPEC.md A2).
 *
 * Plain text, no highlighting, real nano chrome. `^X` leaves and `^O` writes;
 * the rest of the shortcut row is honest about being decorative.
 */

const SHORTCUTS: [string, string][] = [
  ['^G', 'Get Help'],
  ['^O', 'Write Out'],
  ['^W', 'Where Is'],
  ['^K', 'Cut'],
  ['^X', 'Exit'],
]

export function NanoPane({ file, onClose }: { file: VFile; onClose: () => void }) {
  const [content, setContent] = useState(file.content)
  const [status, setStatus] = useState<string | null>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const dirty = content !== file.content

  useEffect(() => {
    areaRef.current?.focus()
  }, [])

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!event.ctrlKey) return
      const element = event.currentTarget

      switch (event.key) {
        case 'x':
          event.preventDefault()
          onClose()
          return
        case 'o': {
          event.preventDefault()
          const lines = content === '' ? 0 : content.split('\n').length
          // Nothing is persisted — the site is a git repo, not a database —
          // so the status line says what actually happened.
          setStatus(`[ Wrote ${lines} lines — to memory only; nothing is saved ]`)
          return
        }
        case 'k': {
          // Cut the current line, as nano does.
          event.preventDefault()
          const position = element.selectionStart ?? 0
          const start = content.lastIndexOf('\n', position - 1) + 1
          const end = content.indexOf('\n', position)
          const next = content.slice(0, start) + (end === -1 ? '' : content.slice(end + 1))
          setContent(next)
          setStatus('[ Cut 1 line ]')
          return
        }
        case 'g':
          event.preventDefault()
          setStatus('[ ^X exits · ^O writes · ^K cuts a line · the rest are decorative ]')
          return
        default:
          event.preventDefault()
          setStatus(`[ ^${event.key.toUpperCase()} is decorative in this build ]`)
      }
    },
    [content, onClose],
  )

  return (
    <div className={styles.pane} role="dialog" aria-label={`nano ${file.name}`}>
      <div className={styles.header}>
        <span className={styles.version}>GNU nano 8.0</span>
        <span className={styles.file}>{file.path}</span>
        <span className={styles.modified}>{dirty ? 'Modified' : ''}</span>
      </div>

      <textarea
        ref={areaRef}
        className={styles.body}
        value={content}
        spellCheck={false}
        onChange={(event) => {
          setContent(event.target.value)
          setStatus(null)
        }}
        onKeyDown={onKeyDown}
        aria-label={`Contents of ${file.name}`}
      />

      <div className={styles.status}>{status}</div>

      <div className={styles.shortcuts}>
        {SHORTCUTS.map(([key, label]) => (
          <span key={key} className={styles.shortcut}>
            <b className={styles.key}>{key}</b> {label}
          </span>
        ))}
      </div>
    </div>
  )
}
