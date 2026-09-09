'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { createRegistry } from '@/lib/shell/commands/index'
import { completePaths } from '@/lib/shell/commands/fs'
import type { OutputNode } from '@/lib/shell/output'
import type { ShellEffects, ThemeName, WindowRequest } from '@/lib/shell/registry'
import { runLine } from '@/lib/shell/run'
import type { VDir } from '@/lib/vfs/types'

import { TerminalActionsContext } from './output/actions'
import { OutputView } from './output/OutputView'
import styles from './Terminal.module.css'

interface Entry {
  id: number
  cwd: string
  input: string
  output: OutputNode[]
}

/** `/` reads as `~`, since a visitor is always home. */
function displayCwd(cwd: string): string {
  return cwd === '/' ? '~' : `~${cwd}`
}

/** Longest string that all candidates start with. */
function commonPrefix(values: string[]): string {
  if (values.length === 0) return ''
  let prefix = values[0]
  for (const value of values.slice(1)) {
    let i = 0
    while (i < prefix.length && i < value.length && prefix[i] === value[i]) i++
    prefix = prefix.slice(0, i)
  }
  return prefix
}

const THEMES: ThemeName[] = ['dark', 'light', 'retro']

export function Terminal({ root }: { root: VDir }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [value, setValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [cwd, setCwd] = useState('/')
  const [theme, setThemeState] = useState<ThemeName>('dark')
  const [busy, setBusy] = useState(false)
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)

  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const oldpwd = useRef('/')
  /** Input as it was before the visitor started walking history. */
  const draft = useRef('')
  const history = useRef<string[]>([])

  const registry = useMemo(() => createRegistry(), [])

  const focusInput = useCallback(() => {
    inputRef.current?.focus()
  }, [])

  const syncCaret = useCallback(() => {
    const element = inputRef.current
    if (element) setCaret(element.selectionStart ?? 0)
  }, [])

  // Keep the newest output in view. `entries` and `busy` both change height.
  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [entries, busy])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('haseeb:theme', theme)
    } catch {
      // Private browsing; the theme simply will not persist.
    }
  }, [theme])

  const effects = useMemo<ShellEffects>(
    () => ({
      setCwd(path) {
        oldpwd.current = cwd
        setCwd(path)
      },
      clearScreen() {
        setEntries([])
      },
      setTheme(next) {
        setThemeState(next)
      },
      openWindow(_request: WindowRequest) {
        // Implemented in M3, when the window manager lands.
      },
      typeIntoPrompt(text) {
        setValue(text)
        setCaret(text.length)
        focusInput()
      },
      openUrl(url) {
        window.open(url, '_blank', 'noopener,noreferrer')
      },
    }),
    [cwd, focusInput],
  )

  const submit = useCallback(
    async (input: string) => {
      const trimmed = input.trim()
      const id = nextId.current++

      // The echoed command line is added before the command runs, so a slow
      // command still shows what is happening.
      setEntries((previous) => [...previous, { id, cwd, input: trimmed, output: [] }])
      setValue('')
      setCaret(0)
      setHistoryIndex(null)
      draft.current = ''

      if (trimmed === '') return

      // Consecutive duplicates are noise in history, as in a real shell.
      if (history.current[history.current.length - 1] !== trimmed) {
        history.current = [...history.current, trimmed]
      }

      setBusy(true)
      try {
        const result = await runLine({
          input: trimmed,
          cwd,
          root,
          env: {
            theme,
            oldpwd: oldpwd.current,
            history: history.current,
            viewportWidth: window.innerWidth,
            guiMinWidth: 1024,
          },
          effects,
          registry,
        })
        setEntries((previous) =>
          previous.map((entry) => (entry.id === id ? { ...entry, output: result.output } : entry)),
        )
      } finally {
        setBusy(false)
        focusInput()
      }
    },
    [cwd, effects, focusInput, registry, root, theme],
  )

  const actions = useMemo(
    () => ({
      run(command: string) {
        if (busy) return
        void submit(command)
      },
      type(text: string) {
        effects.typeIntoPrompt(text)
      },
    }),
    [busy, effects, submit],
  )

  /** Tab completion: command names in the first position, paths after. */
  const complete = useCallback(() => {
    const element = inputRef.current
    if (!element) return

    const position = element.selectionStart ?? value.length
    const before = value.slice(0, position)
    const after = value.slice(position)

    const wordStart = Math.max(before.lastIndexOf(' '), before.lastIndexOf('|')) + 1
    const word = before.slice(wordStart)
    const isFirstWord = before.slice(0, wordStart).trim() === ''

    const candidates = isFirstWord
      ? registry.names().filter((name) => name.startsWith(word) && name.length > 1)
      : completePaths(root, cwd, word)

    if (candidates.length === 0) return

    if (candidates.length === 1) {
      const single = candidates[0]
      // Directories invite another segment; everything else gets a space.
      const suffix = single.endsWith('/') ? '' : ' '
      const next = before.slice(0, wordStart) + single + suffix + after
      setValue(next)
      const position = wordStart + single.length + suffix.length
      requestAnimationFrame(() => {
        element.setSelectionRange(position, position)
        setCaret(position)
      })
      return
    }

    const prefix = commonPrefix(candidates)
    if (prefix.length > word.length) {
      const next = before.slice(0, wordStart) + prefix + after
      setValue(next)
      const position = wordStart + prefix.length
      requestAnimationFrame(() => {
        element.setSelectionRange(position, position)
        setCaret(position)
      })
      return
    }

    // Ambiguous and no progress to make: show the options, as bash does.
    setEntries((previous) => [
      ...previous,
      {
        id: nextId.current++,
        cwd,
        input: value,
        output: [
          {
            kind: 'listing',
            long: false,
            entries: candidates.map((name) => ({
              name,
              path: name,
              kind: name.endsWith('/') ? ('dir' as const) : ('file' as const),
              size: 0,
              mtime: '',
            })),
          },
        ],
      },
    ])
  }, [cwd, registry, root, value])

  const walkHistory = useCallback(
    (direction: -1 | 1) => {
      const entries = history.current
      if (entries.length === 0) return

      if (historyIndex === null) {
        if (direction === 1) return
        draft.current = value
        const index = entries.length - 1
        setHistoryIndex(index)
        setValue(entries[index])
        setCaret(entries[index].length)
        return
      }

      const next = historyIndex + direction
      if (next < 0) return
      if (next >= entries.length) {
        // Walked past the newest entry: back to whatever was being typed.
        setHistoryIndex(null)
        setValue(draft.current)
        setCaret(draft.current.length)
        return
      }
      setHistoryIndex(next)
      setValue(entries[next])
      setCaret(entries[next].length)
    },
    [historyIndex, value],
  )

  const onKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const element = event.currentTarget
      const position = element.selectionStart ?? 0

      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault()
        if (!busy) void submit(value)
        return
      }

      if (event.key === 'Tab') {
        event.preventDefault()
        complete()
        return
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault()
        walkHistory(-1)
        return
      }

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        walkHistory(1)
        return
      }

      if (!event.ctrlKey) return

      switch (event.key) {
        case 'c': {
          // Abandon the line, leaving it visible with a `^C` marker.
          event.preventDefault()
          setEntries((previous) => [
            ...previous,
            { id: nextId.current++, cwd, input: `${value}^C`, output: [] },
          ])
          setValue('')
          setCaret(0)
          setHistoryIndex(null)
          break
        }
        case 'l':
          event.preventDefault()
          setEntries([])
          break
        case 'a':
          event.preventDefault()
          element.setSelectionRange(0, 0)
          setCaret(0)
          break
        case 'e':
          event.preventDefault()
          element.setSelectionRange(value.length, value.length)
          setCaret(value.length)
          break
        case 'u': {
          event.preventDefault()
          const next = value.slice(position)
          setValue(next)
          requestAnimationFrame(() => {
            element.setSelectionRange(0, 0)
            setCaret(0)
          })
          break
        }
        case 'k': {
          event.preventDefault()
          setValue(value.slice(0, position))
          setCaret(position)
          break
        }
        case 'w': {
          event.preventDefault()
          const before = value.slice(0, position).replace(/\s*\S+$/, '')
          setValue(before + value.slice(position))
          requestAnimationFrame(() => {
            element.setSelectionRange(before.length, before.length)
            setCaret(before.length)
          })
          break
        }
        default:
          break
      }
    },
    [busy, complete, cwd, submit, value, walkHistory],
  )

  // Clicking anywhere in the terminal focuses the prompt, unless the visitor
  // is selecting text or clicking something interactive.
  const onMouseUp = useCallback(
    (event: React.MouseEvent) => {
      if (window.getSelection()?.toString()) return
      if ((event.target as HTMLElement).closest('a, button')) return
      focusInput()
    },
    [focusInput],
  )

  const cycleTheme = useCallback(() => {
    setThemeState((current) => THEMES[(THEMES.indexOf(current) + 1) % THEMES.length])
  }, [])

  return (
    <TerminalActionsContext.Provider value={actions}>
      <div className={styles.frame}>
        <div className={styles.titlebar}>
          <span className={styles.lights} aria-hidden>
            <i /> <i /> <i />
          </span>
          <span className={styles.title}>haseeb — zsh — {displayCwd(cwd)}</span>
          <button type="button" className={styles.themeButton} onClick={cycleTheme}>
            {theme}
          </button>
        </div>

        <div
          ref={scrollRef}
          className={styles.scroll}
          onMouseUp={onMouseUp}
          role="log"
          aria-live="polite"
          aria-label="Terminal output"
        >
          <div className={styles.stream}>
            {entries.map((entry) => (
              <div key={entry.id} className={styles.entry}>
                <div className={styles.echo}>
                  <Prompt cwd={entry.cwd} />
                  <span className={styles.echoInput}>{entry.input}</span>
                </div>
                <OutputView nodes={entry.output} />
              </div>
            ))}

            <div className={styles.inputRow}>
              <Prompt cwd={cwd} />
              <div className={styles.inputWrap}>
                {/* Mirrors the input to position a block caret exactly, even
                    across wrapped lines, without measuring anything. */}
                <div className={styles.mirror} aria-hidden>
                  {value.slice(0, caret)}
                  <span className={`${styles.caret} ${busy ? styles.caretBusy : ''}`} />
                  {value.slice(caret)}
                </div>
                <textarea
                  ref={inputRef}
                  className={styles.input}
                  value={value}
                  rows={1}
                  spellCheck={false}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  aria-label="Command input"
                  onChange={(event) => {
                    setValue(event.target.value)
                    setCaret(event.target.selectionStart ?? 0)
                    setHistoryIndex(null)
                  }}
                  onKeyDown={onKeyDown}
                  onKeyUp={syncCaret}
                  onClick={syncCaret}
                  onSelect={syncCaret}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </TerminalActionsContext.Provider>
  )
}

function Prompt({ cwd }: { cwd: string }) {
  return (
    <span className={styles.prompt} aria-hidden>
      <span className={styles.user}>haseeb</span>
      <span className={styles.at}>@</span>
      <span className={styles.host}>web</span>
      <span className={styles.path}>{displayCwd(cwd)}</span>
      <span className={styles.sigil}>❯</span>
    </span>
  )
}
