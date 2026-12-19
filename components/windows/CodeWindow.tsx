'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ThemeName } from '@/lib/shell/registry'
import { dirname } from '@/lib/vfs/resolve'
import { isDir, type VDir, type VFile } from '@/lib/vfs/types'

import { Markdown } from '../output/Markdown'
import { Window } from './Window'
import styles from './CodeWindow.module.css'

/**
 * The `code` app: an editor window with two views — a rendered Preview and a
 * real Monaco Source editor — plus the usual chrome (explorer, tabs, status
 * bar).
 *
 * Monaco is behind a dynamic import that is only rendered once the Source tab
 * is opened. AI-opened files start on Preview, so a visitor who only reads
 * what Claude opened never downloads the editor bundle.
 */

const MonacoEditor = dynamic(() => import('./MonacoEditor'), {
  ssr: false,
  loading: () => <div className={styles.loading}>loading editor…</div>,
})

export type EditorOrigin = 'ai' | 'shell'
export type EditorMode = 'preview' | 'source'

interface CodeWindowProps {
  file: VFile
  siblings: VDir | null
  theme: ThemeName
  placement?: 'center' | 'dock-right'
  /** `ai` opens on Preview with the Explorer collapsed; `shell` is `code`. */
  origin?: EditorOrigin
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
  origin = 'ai',
  onClose,
  onOpenFile,
}: CodeWindowProps) {
  // Edits belong to the file they were made in. Keying both by path means
  // switching files in the Explorer shows the new file's content and dirty
  // state even before any effect runs, without remounting the window itself.
  const [edit, setEdit] = useState({ path: file.path, content: file.content })
  const [cursor, setCursor] = useState({ path: file.path, line: 1, column: 1 })
  const [mode, setMode] = useState<EditorMode>(origin === 'shell' ? 'source' : 'preview')
  const [explorerOpen, setExplorerOpen] = useState(origin === 'shell')
  const previousOrigin = useRef(origin)

  useEffect(() => {
    if (previousOrigin.current === origin) return
    previousOrigin.current = origin
    setMode(origin === 'shell' ? 'source' : 'preview')
    setExplorerOpen(origin === 'shell')
  }, [origin])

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
  // AI-opened windows keep the explorer as a compact overlay so all of the
  // width goes to reading; `code` from the shell keeps the classic column.
  const compactExplorer = origin !== 'shell'

  return (
    <Window
      title={file.name}
      subtitle={dirname(file.path)}
      placement={placement}
      explorerOpen={explorerOpen}
      onToggleExplorer={() => setExplorerOpen((open) => !open)}
      onClose={onClose}
    >
      <div className={styles.layout}>
        {explorerOpen ? (
          <aside
            className={`${styles.sidebar} ${compactExplorer ? styles.sidebarOverlay : ''}`}
            aria-label="Explorer"
          >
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
        ) : null}

        <div className={styles.main}>
          <div className={styles.tabs} role="tablist" aria-label={`${file.name} view`}>
            <button
              type="button"
              role="tab"
              id="editor-tab-preview"
              aria-selected={mode === 'preview'}
              aria-controls="editor-panel"
              className={`${styles.tab} ${mode === 'preview' ? styles.tabActive : ''}`}
              onClick={() => setMode('preview')}
            >
              <span className={styles.tabName}>{file.name}</span>
              <span className={styles.tabKind}>Preview</span>
              {dirty && mode === 'preview' ? (
                <span className={styles.dirty} title="unsaved changes" aria-label="unsaved">
                  ●
                </span>
              ) : null}
            </button>
            <button
              type="button"
              role="tab"
              id="editor-tab-source"
              aria-selected={mode === 'source'}
              aria-controls="editor-panel"
              className={`${styles.tab} ${mode === 'source' ? styles.tabActive : ''}`}
              onClick={() => setMode('source')}
            >
              <span className={styles.tabName}>{file.name}</span>
              <span className={styles.tabKind}>Source</span>
              {dirty && mode === 'source' ? (
                <span className={styles.dirty} title="unsaved changes" aria-label="unsaved">
                  ●
                </span>
              ) : null}
            </button>
            <div className={styles.tabFiller} />
          </div>

          {mode === 'preview' ? (
            <div
              id="editor-panel"
              role="tabpanel"
              aria-labelledby="editor-tab-preview"
              className={styles.preview}
            >
              <Markdown source={content} variant="prose" />
            </div>
          ) : (
            <div
              id="editor-panel"
              role="tabpanel"
              aria-labelledby="editor-tab-source"
              className={styles.editorHost}
            >
              <MonacoEditor
                key={file.path}
                value={file.content}
                language={languageFor(file)}
                theme={theme}
                onChange={onChange}
                onCursorChange={onCursorChange}
              />
            </div>
          )}
        </div>
      </div>

      <div className={styles.statusbar}>
        <span className={styles.branch}>⎇ main</span>
        <span className={styles.statusSpacer} />
        {mode === 'source' ? (
          <span>
            Ln {position.line}, Col {position.column}
          </span>
        ) : null}
        <span>{lines} lines</span>
        <span>UTF-8</span>
        <span>{languageFor(file) === 'markdown' ? 'Markdown' : 'Plain Text'}</span>
        <span>{mode === 'preview' ? 'Preview' : 'Source'}</span>
        {/* Edits are real but deliberately not persisted — say so rather
            than letting someone think they changed the site. */}
        <span className={styles.ephemeral}>{dirty ? 'edited (not saved)' : 'read-only-ish'}</span>
      </div>
    </Window>
  )
}
