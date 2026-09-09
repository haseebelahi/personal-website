'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { BOOT_SEQUENCE, DEEP_LINK_BANNER } from '@/lib/shell/boot'
import { createRegistry } from '@/lib/shell/commands/index'
import { completePaths } from '@/lib/shell/commands/fs'
import type { OutputNode, Span } from '@/lib/shell/output'
import type { ShellEffects, ThemeName, WindowRequest } from '@/lib/shell/registry'
import { runLine } from '@/lib/shell/run'
import { lookup } from '@/lib/vfs/resolve'
import { isFile, type VDir, type VFile } from '@/lib/vfs/types'

import { TerminalActionsContext } from './output/actions'
import { OutputView } from './output/OutputView'
import { CodeWindow } from './windows/CodeWindow'
import { NanoPane } from './windows/NanoPane'
import styles from './Terminal.module.css'

interface Entry {
  id: number
  /**
   * `command` echoes a prompt and the typed line above its output — including
   * for a bare Enter, which a real shell answers with a fresh prompt. `log` is
   * printed by the terminal itself and has no prompt.
   */
  kind: 'command' | 'log'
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
  const [booting, setBooting] = useState(true)
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  /** One GUI app at a time — see SPEC.md A1. */
  const [app, setApp] = useState<WindowRequest | null>(null)

  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const oldpwd = useRef('/')
  /** Set on first read rather than during render, which must stay pure. */
  const startedAt = useRef<number | null>(null)
  const skipBoot = useRef(false)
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
      openWindow(request) {
        setApp(request)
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

  const runCommand = useCallback(
    async (input: string, { record }: { record: boolean }) => {
      const trimmed = input.trim()
      const id = nextId.current++

      // The echoed command line is added before the command runs, so a slow
      // command still shows what is happening.
      setEntries((previous) => [
        ...previous,
        { id, kind: 'command', cwd, input: trimmed, output: [] },
      ])
      if (record) {
        setValue('')
        setCaret(0)
        setHistoryIndex(null)
        draft.current = ''
      }

      if (trimmed === '') return

      // Consecutive duplicates are noise in history, as in a real shell.
      // Commands the boot sequence ran are not recorded: the visitor did not
      // type them, so `↑` should not surface them.
      if (record && history.current[history.current.length - 1] !== trimmed) {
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
            startedAt: (startedAt.current ??= Date.now()),
          },
          effects,
          registry,
        })
        setEntries((previous) =>
          previous.map((entry) => (entry.id === id ? { ...entry, output: result.output } : entry)),
        )
      } finally {
        setBusy(false)
      }
    },
    [cwd, effects, registry, root, theme],
  )

  const submit = useCallback(
    (input: string) => {
      void runCommand(input, { record: true }).then(focusInput)
    },
    [focusInput, runCommand],
  )

  // The boot effect must run exactly once, but `runCommand` changes identity
  // whenever cwd or theme does. A ref keeps the effect's dependencies empty.
  const runCommandRef = useRef(runCommand)
  useEffect(() => {
    runCommandRef.current = runCommand
  }, [runCommand])

  const actions = useMemo(
    () => ({
      run(command: string) {
        if (busy) return
        submit(command)
      },
      type(text: string) {
        effects.typeIntoPrompt(text)
      },
    }),
    [busy, effects, submit],
  )


  /**
   * Boot. Runs once on mount: prints a short log, then runs `ls` and
   * `cat about.md` through the real shell so the output is genuine. Any
   * keypress or click collapses the remaining delays to zero.
   *
   * A `?c=` deep link replaces the sequence with a one-line banner and that
   * command, so a shared link lands on the thing it is meant to show.
   */
  useEffect(() => {
    const skip = () => {
      skipBoot.current = true
    }
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)

    let cancelled = false
    const wait = (ms: number) =>
      new Promise<void>((resolve) => setTimeout(resolve, skipBoot.current ? 0 : ms))

    const pushLog = (spans: Span[]) => {
      setEntries((previous) => [
        ...previous,
        {
          id: nextId.current++,
          kind: 'log',
          cwd: '/',
          input: '',
          output: [{ kind: 'lines', lines: [spans] }],
        },
      ])
    }

    const boot = async () => {
      // React invokes effects twice in development: the first pass is
      // cancelled by its cleanup, and this pass starts from a clean scrollback
      // rather than being suppressed by a "has booted" guard, which would
      // cancel the run that matters.
      setEntries([])
      const deepLink = new URLSearchParams(window.location.search).get('c')

      if (deepLink) {
        pushLog(DEEP_LINK_BANNER)
        await runCommandRef.current(deepLink, { record: false })
      } else {
        for (const step of BOOT_SEQUENCE) {
          await wait(step.delay)
          if (cancelled) return
          if (step.type === 'log') pushLog(step.spans)
          else await runCommandRef.current(step.input, { record: false })
        }
      }

      if (cancelled) return
      setBooting(false)
      focusInput()
    }

    void boot()

    return () => {
      cancelled = true
      window.removeEventListener('keydown', skip)
      window.removeEventListener('pointerdown', skip)
    }
  }, [focusInput])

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
        kind: 'command',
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
        if (!busy) submit(value)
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
            { id: nextId.current++, kind: 'command', cwd, input: `${value}^C`, output: [] },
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

  const openFile = useMemo<VFile | null>(() => {
    if (!app) return null
    const node = lookup(root, app.path)
    return node && isFile(node) ? node : null
  }, [app, root])

  const openFileDir = useMemo<VDir | null>(() => {
    if (!openFile) return null
    const parent = lookup(root, openFile.path.split('/').slice(0, -1).join('/') || '/')
    return parent && parent.kind === 'dir' ? parent : null
  }, [openFile, root])

  const closeApp = useCallback(() => {
    setApp(null)
    focusInput()
  }, [focusInput])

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
          <span className={styles.title}>
            {booting ? 'booting — press any key to skip' : `haseeb — zsh — ${displayCwd(cwd)}`}
          </span>
          <button type="button" className={styles.themeButton} onClick={cycleTheme}>
            {theme}
          </button>
        </div>

        <div className={styles.viewport}>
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
                {entry.kind === 'command' ? (
                  <div className={styles.echo}>
                    <Prompt cwd={entry.cwd} />
                    <span className={styles.echoInput}>{entry.input}</span>
                  </div>
                ) : null}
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

          {openFile && app?.app === 'nano' ? (
            <NanoPane file={openFile} onClose={closeApp} />
          ) : null}
        </div>
      </div>

      {openFile && app?.app === 'code' ? (
        <CodeWindow
          file={openFile}
          siblings={openFileDir}
          theme={theme}
          onClose={closeApp}
          onOpenFile={(path) => setApp({ app: 'code', path })}
        />
      ) : null}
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
