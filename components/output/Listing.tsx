'use client'

import type { ListingEntry } from '@/lib/shell/output'

import { useTerminalActions } from './actions'
import styles from './output.module.css'

/** `ls -l` sizes: bytes under 1K, otherwise one decimal place. */
function formatSize(entry: ListingEntry): string {
  if (entry.kind === 'dir') return `${entry.size}`
  if (entry.size < 1024) return `${entry.size}`
  return `${(entry.size / 1024).toFixed(1)}K`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** `ls`-style date: day, month, and time — no year, as in a real listing. */
function formatDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '           '
  const day = String(date.getDate()).padStart(2, ' ')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${MONTHS[date.getMonth()]} ${day} ${hours}:${minutes}`
}

function commandFor(entry: ListingEntry): string {
  return entry.kind === 'dir' ? `ls ${entry.path}` : `cat ${entry.path}`
}

function EntryName({ entry }: { entry: ListingEntry }) {
  const actions = useTerminalActions()
  const command = commandFor(entry)
  return (
    <button
      type="button"
      className={`${styles.entry} ${entry.kind === 'dir' ? styles.entryDir : ''}`}
      onClick={() => actions.run(command)}
      title={`run \`${command}\``}
    >
      {entry.name}
      {entry.kind === 'dir' ? '/' : ''}
    </button>
  )
}

export function Listing({ entries, long }: { entries: ListingEntry[]; long: boolean }) {
  if (entries.length === 0) {
    return <div className={styles.emptyDir}>(empty)</div>
  }

  if (long) {
    return (
      <div className={styles.longListing}>
        {entries.map((entry) => (
          <div key={entry.path} className={styles.longRow}>
            <span className={styles.mode}>{entry.kind === 'dir' ? 'drwxr-xr-x' : '-rw-r--r--'}</span>
            <span className={styles.size}>{formatSize(entry)}</span>
            <span className={styles.date}>{formatDate(entry.mtime)}</span>
            <EntryName entry={entry} />
            {entry.description ? (
              <span className={styles.description}>{entry.description}</span>
            ) : null}
          </div>
        ))}
      </div>
    )
  }

  // Column count comes from the widest name, so the grid reflows with the
  // viewport the way a real terminal does — no measurement needed.
  const widest = Math.max(...entries.map((entry) => entry.name.length)) + 3
  return (
    <div
      className={styles.shortListing}
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${widest}ch, max-content))` }}
    >
      {entries.map((entry) => (
        <EntryName key={entry.path} entry={entry} />
      ))}
    </div>
  )
}
