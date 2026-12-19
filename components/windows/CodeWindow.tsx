'use client'

import dynamic from 'next/dynamic'
import { useCallback, useMemo, useState } from 'react'

import type { ThemeName } from '@/lib/shell/registry'
import { dirname } from '@/lib/vfs/resolve'
import { isDir, type VDir, type VFile } from '@/lib/vfs/types'

import { Window } from './Window'
import styles from './CodeWindow.module.css'

/**
 * The `code` app: an editor window with the chrome you would expect — file
 * tree, a tab, a status bar — wrapped around a real Monaco instance.
 *
 * Monaco is behind a dynamic import so its bundle is fetched on the first
 * `code` and never on a visit that does not run it.
 */

const MonacoEditor = dynamic(() => import('./MonacoEditor'), {
  ssr: false,
  loading: () => <div className={styles.loading}>loading editor…</div>,
})

interface CodeWindowProps {
  file: VFile
  siblings: VDir | null
  theme: ThemeName
  placement?: 'center' | 'dock-right'
  onClose: () => void
  onOpenFile: (path: string) => void
}

/** Monaco language id for a file. Only markdown ships today. */
function languageFor(file: VFile): string {
  return file.ext === 'md' ? 'markdown' : 'plaintext'
}

export function CodeWindow({
  file,
  siblings,
  theme,
  placement,
  onClose,
  onOpenFile,
}: CodeWindowProps) {
  // Edits belong to the file they were made in. Keying both by path means
  // switching files in the Explorer shows the new file's content and dirty
  // state even before any effect runs, without remounting the window itself
  // (which would reset its dragged position).
  const [edit, setEdit] = useState({ path: file.path, content: file.content })
  const [cursor, setCursor] = useState({ path: file.path, line: 1, column: 1 })
  const content = edit.path === file.path ? edit.content : file.content
  const position = cursor.path === file.path ? cursor : { line: 1, column: 1 }
  const dirty = content !== file.content

  const onChange = useCallback(
    (next: string) => setEdit({ path: file.path, content: next }),
    [file.path],
  )
  const onCursorChange = useCallback(
    (next: { line: number; column: number }) =>
      setCursor({ path: file.path, line: next.line, column: next.column }),
    [file.path],
  )

  const tree = useMemo(
    () => (siblings ? siblings.children.filter((child) => !child.name.startsWith('.')) : []),
    [siblings],
  )

  const lines = content === '' ? 0 : content.split('\n').length

  return (
    <Window
      title={file.name}
      subtitle={dirname(file.path)}
      placement={placement}
      onClose={onClose}
    >
      <div className={styles.layout}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarHeader}>Explorer</div>
          <div className={styles.treeRoot}>
            {dirname(file.path) === '/' ? '~' : dirname(file.path).slice(1)}
          </div>
          <ul className={styles.tree}>
            {tree.map((node) => (
              <li key={node.path}>
                <button
                  type="button"
                  className={`${styles.treeItem} ${
                    node.path === file.path ? styles.treeItemActive : ''
                  }`}
                  disabled={isDir(node)}
                  onClick={() => onOpenFile(node.path)}
                >
                  <span className={styles.treeIcon} aria-hidden>
                    {isDir(node) ? '▸' : '·'}
                  </span>
                  {node.name}
                </button>
              </li>
            ))}
          </ul>
        </aside>

        <div className={styles.main}>
          <div className={styles.tabs}>
            <div className={styles.tab}>
              <span>{file.name}</span>
              {dirty ? (
                <span className={styles.dirty} title="unsaved changes" aria-label="unsaved">
                  ●
                </span>
              ) : null}
            </div>
            <div className={styles.tabFiller} />
          </div>

          <div className={styles.editorHost}>
            <MonacoEditor
              key={file.path}
              value={file.content}
              language={languageFor(file)}
              theme={theme}
              onChange={onChange}
              onCursorChange={onCursorChange}
            />
          </div>

        </div>
      </div>

      <div className={styles.statusbar}>
        <span className={styles.branch}>⎇ main</span>
        <span className={styles.statusSpacer} />
        <span>
          Ln {position.line}, Col {position.column}
        </span>
        <span>{lines} lines</span>
        <span>UTF-8</span>
        <span>{languageFor(file) === 'markdown' ? 'Markdown' : 'Plain Text'}</span>
        {/* Edits are real but deliberately not persisted — say so rather
            than letting someone think they changed the site. */}
        <span className={styles.ephemeral}>{dirty ? 'edited (not saved)' : 'read-only-ish'}</span>
      </div>
    </Window>
  )
}
