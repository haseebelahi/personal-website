'use client'

import { useEffect, useRef } from 'react'

import * as monaco from 'monaco-editor/editor/editor.api'
// Only the languages our content actually uses. Monaco 0.56 exposes each
// language as its own registration, so importing the barrel would pull ~80 of
// them into the bundle for no reason.
import 'monaco-editor/languages/definitions/markdown/register'

import styles from './CodeWindow.module.css'

/**
 * The editor itself, loaded only when a `code` window opens.
 *
 * Monaco is imported as ESM rather than through its AMD bundle or a CDN, so
 * the bundler tree-shakes it and it is served from our own origin. This module
 * is behind a dynamic import — nothing here is in the initial payload.
 */

/** One theme per site theme, defined once at module load. */
let themesDefined = false

function defineThemes() {
  if (themesDefined) return
  themesDefined = true

  monaco.editor.defineTheme('haseeb-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'e8e6e3', background: '16161a' },
      { token: 'comment', foreground: '87847e', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'd97757' },
      { token: 'string', foreground: '8fbf7f' },
      { token: 'number', foreground: 'e0af68' },
      { token: 'variable', foreground: '7aa2f7' },
    ],
    colors: {
      'editor.background': '#16161a',
      'editor.foreground': '#e8e6e3',
      'editorLineNumber.foreground': '#3d3d47',
      'editorLineNumber.activeForeground': '#a09d97',
      'editor.selectionBackground': '#d9775747',
      'editor.lineHighlightBackground': '#1c1c21',
      'editorCursor.foreground': '#d97757',
      'editorIndentGuide.background1': '#2a2a31',
    },
  })

  monaco.editor.defineTheme('haseeb-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: '1f1e1c' },
      { token: 'comment', foreground: '706c63', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'c2410c' },
      { token: 'string', foreground: '3f7d31' },
    ],
    colors: {
      'editor.background': '#ffffff',
      'editor.foreground': '#1f1e1c',
      'editorCursor.foreground': '#c2410c',
      'editor.lineHighlightBackground': '#f7f6f3',
    },
  })
}

interface MonacoEditorProps {
  value: string
  language: string
  theme: 'dark' | 'light' | 'retro'
  onChange: (value: string) => void
  onCursorChange: (position: { line: number; column: number }) => void
}

export default function MonacoEditor({
  value,
  language,
  theme,
  onChange,
  onCursorChange,
}: MonacoEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  // Callbacks are read through refs so changing them never recreates the
  // editor, which would lose cursor position and undo history.
  const callbacks = useRef({ onChange, onCursorChange })
  useEffect(() => {
    callbacks.current = { onChange, onCursorChange }
  }, [onChange, onCursorChange])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    defineThemes()

    const editor = monaco.editor.create(host, {
      value,
      language,
      automaticLayout: true,
      fontFamily:
        getComputedStyle(document.body).fontFamily || 'ui-monospace, monospace',
      fontSize: 13,
      lineHeight: 21,
      minimap: { enabled: true, renderCharacters: false, maxColumn: 60 },
      scrollBeyondLastLine: false,
      renderWhitespace: 'selection',
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      padding: { top: 12, bottom: 12 },
      wordWrap: 'on',
      // No language server is bundled, so nothing can produce markers.
      renderValidationDecorations: 'off',
      scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
    })
    editorRef.current = editor

    const changeSubscription = editor.onDidChangeModelContent(() => {
      callbacks.current.onChange(editor.getValue())
    })
    const cursorSubscription = editor.onDidChangeCursorPosition((event) => {
      callbacks.current.onCursorChange({
        line: event.position.lineNumber,
        column: event.position.column,
      })
    })

    editor.focus()

    return () => {
      changeSubscription.dispose()
      cursorSubscription.dispose()
      editor.getModel()?.dispose()
      editor.dispose()
      editorRef.current = null
    }
    // Created once. `value` and `language` are the initial state; later changes
    // to them come from this editor itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    monaco.editor.setTheme(theme === 'light' ? 'haseeb-light' : 'haseeb-dark')
  }, [theme])

  return <div ref={hostRef} className={styles.editor} />
}
