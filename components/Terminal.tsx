'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ChatQuestion, ChatReply } from './ai/ChatTurn'
import type { ToolTrace } from './ai/types'
import { streamChat, type ChatWireMessage } from '@/lib/ai/client'
import { trackChatStart, trackCommand } from '@/lib/analytics'
import { BOOT_DURATION, BOOT_SEQUENCE, DEEP_LINK_BANNER } from '@/lib/shell/boot'
import { deriveWelcome } from '@/lib/shell/welcome'
import { AGENTS, AGENT_EXAMPLES } from '@/lib/shell/commands/ai'
import { createRegistry } from '@/lib/shell/commands/index'
import { completePaths } from '@/lib/shell/commands/fs'
import { toText } from '@/lib/shell/output'
import type { OutputNode, Span } from '@/lib/shell/output'
import type { AgentName, ShellEffects, WindowRequest } from '@/lib/shell/registry'
import { THEMES, useTheme, writeTheme } from '@/lib/theme'
import { looksLikeQuestion } from '@/lib/shell/question'
import { runLine } from '@/lib/shell/run'
import { writeMode } from '@/lib/mode'
import { lookup } from '@/lib/vfs/resolve'
import { isFile, type VDir, type VFile } from '@/lib/vfs/types'

import { TerminalActionsContext } from './output/actions'
import { OutputView } from './output/OutputView'
import { CodeWindow } from './windows/CodeWindow'
import { NanoPane } from './windows/NanoPane'
import styles from './Terminal.module.css'

/**
 * One block in the scrollback.
 *
 * `command` echoes a prompt and the typed line above its output — including
 * for a bare Enter, which a real shell answers with a fresh prompt. `log` is
 * printed by the terminal itself and has no prompt. The two chat kinds are
 * entries rather than separate state so a conversation interleaves with
 * command output in the order it actually happened.
 */
type Entry =
  | { id: number; kind: 'command'; cwd: string; input: string; output: OutputNode[] }
  | { id: number; kind: 'log'; output: OutputNode[] }
  | { id: number; kind: 'ask'; text: string; resolved?: 'yes' | 'no' }
  | { id: number; kind: 'chat-user'; text: string }
  | {
      id: number
      kind: 'chat-reply'
      agent: AgentName
      text: string
      tools: ToolTrace[]
      streaming: boolean
      error?: string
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

/** Landing next steps. Each is a command with a plain-page fallback link. */
const WELCOME_STEPS: { label: string; command: string; href?: string }[] = [
  { label: 'about', command: 'about', href: '/about' },
  { label: 'projects', command: 'projects', href: '/projects' },
  { label: 'experience', command: 'experience', href: '/experience' },
  { label: 'resume', command: 'resume', href: '/haseeb-elahi-cv.pdf' },
  { label: '✦ ask claude', command: 'claude', href: '/' },
  { label: 'help', command: 'help' },
]

/** Persistent shell-mode hint bar chips. */
const HINT_CHIPS: { label: string; command: string }[] = [
  { label: 'about', command: 'about' },
  { label: 'projects', command: 'projects' },
  { label: 'resume', command: 'resume' },
  { label: '✦ ask claude', command: 'claude' },
  { label: 'help', command: 'help' },
]

export function Terminal({ root }: { root: VDir }) {
  const [entries, setEntries] = useState<Entry[]>([])
  const [value, setValue] = useState('')
  const [caret, setCaret] = useState(0)
  const [cwd, setCwd] = useState('/')
  const theme = useTheme()
  const [busy, setBusy] = useState(false)
  /** True once a `?c=` deep link has taken over the landing screen. */
  const [deepLinked, setDeepLinked] = useState(false)
  /** Collapses the boot-log animation when the visitor interacts early. */
  const [bootSkipped, setBootSkipped] = useState(false)
  /** Screen-reader announcement, kept outside the scrollback and input. */
  const [announcement, setAnnouncement] = useState<{ id: number; text: string } | null>(null)
  const [historyIndex, setHistoryIndex] = useState<number | null>(null)
  /** One GUI app at a time — see SPEC.md A1. */
  const [app, setApp] = useState<WindowRequest | null>(null)
  /** Mirrors `app` synchronously so focus logic can see an app opening. */
  const appRef = useRef<WindowRequest | null>(null)
  /** Non-null while the prompt belongs to an assistant instead of the shell. */
  const [agent, setAgent] = useState<AgentName | null>(null)
  /** A sentence the visitor typed that looks like a question for Claude. */
  const [pendingAsk, setPendingAsk] = useState<{ id: number; text: string } | null>(null)

  const router = useRouter()
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const nextId = useRef(0)
  const announceId = useRef(0)
  const oldpwd = useRef('/')
  /** Set on first read rather than during render, which must stay pure. */
  const startedAt = useRef<number | null>(null)
  /** Input as it was before the visitor started walking history. */
  const draft = useRef('')
  /** Value whose ambiguous completion was just printed, to avoid repeating it. */
  const lastListed = useRef<string | null>(null)
  const history = useRef<string[]>([])
  /** Conversation sent to the model; separate from shell history. */
  const chatHistory = useRef<ChatWireMessage[]>([])
  const inFlight = useRef<AbortController | null>(null)
  /** Signed Turnstile proof issued once per conversation; reset with history. */
  const conversationToken = useRef<string | undefined>(undefined)
  /** Lets `startChat` ask a question before `sendChat` is declared below. */
  const sendChatRef = useRef<((question: string, agent: AgentName) => Promise<void>) | null>(null)
  /** Clicked output routes through here, so it matches what typing would do. */
  const submitLineRef = useRef<((text: string) => void) | null>(null)
  /** Entry whose top should stay pinned to the top of the viewport (`?c=`). */
  const pinEntry = useRef<number | null>(null)

  const registry = useMemo(() => createRegistry(), [])
  const welcome = useMemo(() => deriveWelcome(root), [root])

  /** One concise sentence for the live region; not per token. */
  const announce = useCallback((text: string) => {
    const clean = text.replace(/\s+/g, ' ').trim()
    if (!clean) return
    const clipped = clean.length > 320 ? `${clean.slice(0, 317)}…` : clean
    setAnnouncement({ id: ++announceId.current, text: clipped })
  }, [])

  /** Never steal focus from a pane or window that is using it. */
  const focusInput = useCallback(() => {
    if (appRef.current) return
    inputRef.current?.focus()
  }, [])

  const setAppState = useCallback((next: WindowRequest | null) => {
    appRef.current = next
    setApp(next)
  }, [])

  const syncCaret = useCallback(() => {
    const element = inputRef.current
    if (element) setCaret(element.selectionStart ?? 0)
  }, [])

  // Keep the newest output in view. `entries` and `busy` both change height.
  // A deep-linked command pins its echoed line to the top instead, so a
  // shared link lands on the start of its output rather than several screens
  // further down.
  useEffect(() => {
    const element = scrollRef.current
    if (!element) return
    if (pinEntry.current !== null) {
      const target = element.querySelector<HTMLElement>(
        `[data-entry-id="${pinEntry.current}"]`,
      )
      if (target) {
        const top =
          target.getBoundingClientRect().top -
          element.getBoundingClientRect().top +
          element.scrollTop
        element.scrollTop = Math.max(0, top - 16)
        return
      }
    }
    element.scrollTop = element.scrollHeight
  }, [entries, busy])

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
        writeTheme(next)
      },
      openWindow(request) {
        setAppState(request)
      },
      typeIntoPrompt(text) {
        setValue(text)
        setCaret(text.length)
        focusInput()
      },
      openUrl(url) {
        window.open(url, '_blank', 'noopener,noreferrer')
      },
      leaveTerminal() {
        // Remember the plain-site choice; the plain site lives at `/`.
        writeMode('page')
        router.push('/')
      },
      startChat(next, question) {
        chatHistory.current = []
        conversationToken.current = undefined
        setAgent(next)
        trackChatStart(next)
        setEntries((previous) => [
          ...previous,
          {
            id: nextId.current++,
            kind: 'log' as const,
            output: [
              {
                kind: 'agent' as const,
                agent: next,
                blurb: AGENTS[next].blurb,
                examples: AGENT_EXAMPLES[next],
              },
            ],
          },
        ])
        if (question) void sendChatRef.current?.(question, next)
      },
    }),
    [cwd, focusInput, router, setAppState],
  )

  const runCommand = useCallback(
    async (
      input: string,
      { record, alignStart = false }: { record: boolean; alignStart?: boolean },
    ) => {
      const trimmed = input.trim()
      const id = nextId.current++
      pinEntry.current = alignStart ? id : null

      // The echoed command line is added before the command runs, so a slow
      // command still shows what is happening.
      setEntries((previous) => [
        ...previous,
        { id, kind: 'command' as const, cwd, input: trimmed, output: [] },
      ])
      if (record) {
        setValue('')
        setCaret(0)
        setHistoryIndex(null)
        draft.current = ''
        lastListed.current = null
      }

      if (trimmed === '') return

      // Consecutive duplicates are noise in history, as in a real shell.
      // Commands the boot sequence ran are not recorded: the visitor did not
      // type them, so `↑` should not surface them.
      if (record && history.current[history.current.length - 1] !== trimmed) {
        history.current = [...history.current, trimmed]
      }
      if (record) {
        const name = trimmed.split(/[\s|;&]+/)[0]
        trackCommand(trimmed, Boolean(registry.get(name)))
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
          effects: {
            ...effects,
            clearScreen() {
              // Drop everything before this command, and strip this command's
              // own echo — the screen was cleared, so showing the line that
              // cleared it is wrong. The entry itself survives because a
              // chained `clear && neofetch` still has output to write into it.
              setEntries((previous) =>
                previous
                  .filter((entry) => entry.id >= id)
                  .map((entry) =>
                    entry.id === id
                      ? { id: entry.id, kind: 'log' as const, output: [] }
                      : entry,
                  ),
              )
            },
          },
          registry,
        })
        setEntries((previous) =>
          previous.map((entry) =>
            entry.id === id && (entry.kind === 'command' || entry.kind === 'log')
              ? { ...entry, output: result.output }
              : entry,
          ),
        )
        if (record) {
          const spoken = toText(result.output)
          if (spoken) announce(spoken)
        }
      } finally {
        setBusy(false)
      }
    },
    [announce, cwd, effects, registry, root, theme],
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


  /**
   * Sends a question to the assistant and streams the reply into the
   * scrollback.
   *
   * The reply entry is created immediately and patched as events arrive, so
   * tool calls appear while they happen rather than after the fact.
   */
  const sendChat = useCallback(
    async (question: string, forAgent: AgentName) => {
      const questionId = nextId.current++
      const replyId = nextId.current++

      setEntries((previous) => [
        ...previous,
        { id: questionId, kind: 'chat-user' as const, text: question },
        {
          id: replyId,
          kind: 'chat-reply' as const,
          agent: forAgent,
          text: '',
          tools: [],
          streaming: true,
        },
      ])
      setValue('')
      setCaret(0)

      const patch = (
        update: (entry: Extract<Entry, { kind: 'chat-reply' }>) => Extract<
          Entry,
          { kind: 'chat-reply' }
        >,
      ) => {
        setEntries((previous) =>
          previous.map((entry) =>
            entry.id === replyId && entry.kind === 'chat-reply' ? update(entry) : entry,
          ),
        )
      }

      chatHistory.current = [...chatHistory.current, { role: 'user', content: question }]

      const controller = new AbortController()
      inFlight.current = controller
      setBusy(true)
      let streamError: string | undefined

      try {
        const { text: answer, conversationToken: nextToken } = await streamChat({
          messages: chatHistory.current,
          conversationToken: conversationToken.current,
          signal: controller.signal,
          onEvent(event) {
            switch (event.type) {
              case 'text':
                patch((entry) => ({ ...entry, text: entry.text + event.delta }))
                break
              case 'tool':
                patch((entry) => ({
                  ...entry,
                  tools: [...entry.tools, { name: event.name, path: event.path }],
                }))
                break
              case 'action':
                // The model can only ask for things the terminal already does.
                if (event.action.kind === 'open_editor') {
                  setAppState({
                    app: 'code',
                    path: event.action.path,
                    placement: 'dock-right',
                  })
                }
                break
              case 'error':
                streamError = event.message
                patch((entry) => ({ ...entry, error: event.message }))
                break
              case 'done':
                break
            }
          },
        })

        if (nextToken) conversationToken.current = nextToken
        if (answer) {
          chatHistory.current = [...chatHistory.current, { role: 'assistant', content: answer }]
        }
        if (!controller.signal.aborted) {
          const spoken = streamError ? `Error: ${streamError}` : answer
          if (spoken) announce(spoken)
        }
      } finally {
        patch((entry) => ({ ...entry, streaming: false }))
        inFlight.current = null
        setBusy(false)
        focusInput()
      }
    },
    [announce, focusInput, setAppState],
  )

  useEffect(() => {
    sendChatRef.current = sendChat
  }, [sendChat])

  const leaveChat = useCallback(() => {
    inFlight.current?.abort()
    inFlight.current = null
    chatHistory.current = []
    conversationToken.current = undefined
    setAgent(null)
  }, [])

  /** Leaves chat mode and prints the shell's "back to zsh" note. */
  const exitChat = useCallback(() => {
    leaveChat()
    setValue('')
    setCaret(0)
    setEntries((previous) => [
      ...previous,
      {
        id: nextId.current++,
        kind: 'log' as const,
        output: [{ kind: 'lines', lines: [[{ text: '← back to zsh', tone: 'faint' }]] }],
      },
    ])
  }, [leaveChat])

  const dismissAsk = useCallback(
    (mark?: 'yes' | 'no') => {
      if (pendingAsk) {
        setEntries((previous) =>
          previous.map((entry) =>
            entry.id === pendingAsk.id && entry.kind === 'ask'
              ? { ...entry, resolved: mark ?? 'no' }
              : entry,
          ),
        )
      }
      setPendingAsk(null)
      setValue('')
      setCaret(0)
    },
    [pendingAsk],
  )

  const resolveAsk = useCallback(
    (accept: boolean) => {
      if (!pendingAsk) return
      const { text } = pendingAsk
      dismissAsk(accept ? 'yes' : 'no')
      if (accept) {
        focusInput()
        effects.startChat('claude', text)
      }
    },
    [dismissAsk, effects, focusInput, pendingAsk],
  )

  // Esc leaves chat mode from anywhere on the page (e.g. after clicking an
  // example question), unless a window is open and handling Esc itself.
  useEffect(() => {
    if (!agent) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (appRef.current) return
      event.preventDefault()
      exitChat()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [agent, exitChat])

  const EXIT_WORDS = ['exit', 'quit', ':q']

  /**
   * Submits a line, whether it was typed or clicked in the output.
   * Clicking a command must behave exactly as typing it would, which means
   * both paths have to agree on who currently owns the prompt.
   */
  const submitLine = useCallback(
    (text: string) => {
      if (busy) return
      if (!agent) {
        if (pendingAsk) {
          const answer = text.trim().toLowerCase()
          if (answer === '' || answer === 'y' || answer === 'yes') {
            resolveAsk(true)
            return
          }
          if (answer === 'n' || answer === 'no') {
            resolveAsk(false)
            return
          }
          // They typed something else: treat it as a fresh command.
          dismissAsk(undefined)
        }
        if (
          looksLikeQuestion(text, (name) => Boolean(registry.get(name)))
        ) {
          const id = nextId.current++
          const question = text.trim()
          trackCommand(question, false)
          setEntries((previous) => [
            ...previous,
            { id, kind: 'ask' as const, text: question },
          ])
          setPendingAsk({ id, text: question })
          if (history.current[history.current.length - 1] !== question) {
            history.current = [...history.current, question]
          }
          setValue('')
          setCaret(0)
          setHistoryIndex(null)
          draft.current = ''
          lastListed.current = null
          return
        }
        submit(text)
        return
      }

      const question = text.trim()
      if (question === '') return

      if (EXIT_WORDS.includes(question)) {
        setEntries((previous) => [
          ...previous,
          { id: nextId.current++, kind: 'chat-user' as const, text: question },
        ])
        exitChat()
        return
      }

      void sendChat(question, agent)
    },
    // EXIT_WORDS is a module-level constant in spirit; it is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [agent, busy, dismissAsk, exitChat, pendingAsk, registry, resolveAsk, sendChat, submit],
  )

  useEffect(() => {
    submitLineRef.current = submitLine
  }, [submitLine])

  const actions = useMemo(
    () => ({
      run(command: string) {
        submitLineRef.current?.(command)
      },
      type(text: string) {
        effects.typeIntoPrompt(text)
      },
    }),
    [effects],
  )


  /**
   * Boot. The boot log and welcome card are server-rendered; the log lines
   * animate in via CSS. On mount we wire the skip gesture and focus the
   * prompt. A `?c=` deep link replaces the landing screen with a one-line
   * banner and that command, so a shared link lands on what it shows.
   */
  useEffect(() => {
    const skip = () => setBootSkipped(true)
    window.addEventListener('keydown', skip)
    window.addEventListener('pointerdown', skip)

    let cancelled = false
    const pushLog = (spans: Span[]) => {
      setEntries((previous) => [
        ...previous,
        {
          id: nextId.current++,
          kind: 'log' as const,
          output: [{ kind: 'lines', lines: [spans] }],
        },
      ])
    }

    const boot = async () => {
      const deepLink = new URLSearchParams(window.location.search).get('c')

      if (deepLink) {
        setDeepLinked(true)
        setEntries([])
        pushLog(DEEP_LINK_BANNER)
        await runCommandRef.current(deepLink, { record: false, alignStart: true })
      } else {
        // Give the staggered fade-in time to finish before announcing focus.
        await new Promise<void>((resolve) => setTimeout(resolve, BOOT_DURATION))
      }

      if (cancelled) return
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
      lastListed.current = null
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
      lastListed.current = null
      const next = before.slice(0, wordStart) + prefix + after
      setValue(next)
      const position = wordStart + prefix.length
      requestAnimationFrame(() => {
        element.setSelectionRange(position, position)
        setCaret(position)
      })
      return
    }

    // Ambiguous and no progress to make: show the options, as bash does —
    // but only once until the visitor changes what they have typed.
    if (lastListed.current === value) return
    lastListed.current = value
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
        lastListed.current = null
        setValue(entries[index])
        setCaret(entries[index].length)
        return
      }

      const next = historyIndex + direction
      if (next < 0) return
      if (next >= entries.length) {
        // Walked past the newest entry: back to whatever was being typed.
        setHistoryIndex(null)
        lastListed.current = null
        setValue(draft.current)
        setCaret(draft.current.length)
        return
      }
      setHistoryIndex(next)
      lastListed.current = null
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
        submitLine(value)
        return
      }

      if (event.key === 'Escape') {
        if (agent) {
          event.preventDefault()
          exitChat()
          return
        }
        if (pendingAsk) {
          event.preventDefault()
          resolveAsk(false)
          return
        }
      }

      if (event.key === 'Tab') {
        // Tab is how keyboard-only visitors move between controls, so it can
        // only be stolen when there is actually something to complete.
        // Shift+Tab always moves focus, and Tab on an empty line moves focus
        // forward — otherwise the terminal is a focus trap.
        if (event.shiftKey || value === '' || agent) return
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
          event.preventDefault()
          if (agent) {
            // In a chat, ^C abandons the conversation, as it would a program.
            exitChat()
            return
          }
          // Otherwise abandon the line, leaving it visible with a `^C` marker.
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
    [agent, complete, cwd, exitChat, pendingAsk, resolveAsk, submitLine, value, walkHistory],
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
    setAppState(null)
    focusInput()
  }, [focusInput, setAppState])

  const cycleTheme = useCallback(() => {
    writeTheme(THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length])
  }, [theme])

  return (
    <TerminalActionsContext.Provider value={actions}>
      <div
        className={`${styles.desk} ${
          app?.app === 'code' && app.placement === 'dock-right' ? styles.deskSplit : ''
        }`}
      >
      <div className={styles.frame}>
        <div className={styles.titlebar}>
          <span className={styles.lights} aria-hidden>
            <i /> <i /> <i />
          </span>
          <span className={styles.title}>
            {agent ? `haseeb — ${agent}` : `haseeb — zsh — ${displayCwd(cwd)}`}
          </span>
          <button
            type="button"
            className={styles.pageButton}
            onClick={() => effects.leaveTerminal()}
            title="Show this site as ordinary web pages"
          >
            view as page
          </button>
          <button type="button" className={styles.themeButton} onClick={cycleTheme}>
            {theme}
          </button>
        </div>

        <p className="sr-only">
          This is a simulated terminal. Type a command and press Enter; `help`
          lists what it understands. Every page here also exists as an ordinary
          web page — press Tab to reach the links, or visit /about.
        </p>

        <main className={styles.viewport} aria-label="Terminal">
          <div
            ref={scrollRef}
            className={styles.scroll}
            onMouseUp={onMouseUp}
          >
          <div className={styles.stream}>
            {!deepLinked ? (
              <div className={styles.boot} aria-hidden="true">
                {BOOT_SEQUENCE.map((step, index) => (
                  <div
                    key={index}
                    className={`${styles.bootLine} ${bootSkipped ? styles.bootInstant : ''}`}
                    style={{ animationDelay: `${step.delay}ms` }}
                  >
                    <OutputView nodes={[{ kind: 'lines', lines: [step.spans] }]} />
                  </div>
                ))}
              </div>
            ) : null}

            {!deepLinked ? (
              <section className={styles.welcome} aria-label="Welcome">
                <h1 className={styles.welcomeName}>{welcome.name}</h1>
                <p className={styles.welcomeTitle}>{welcome.title}</p>
                <p className={styles.welcomeSummary}>{welcome.summary}</p>
                <div className={styles.welcomeSteps}>
                  {WELCOME_STEPS.map((step) =>
                    step.href ? (
                      <a
                        key={step.command}
                        href={step.href}
                        className={styles.step}
                        onClick={(event) => {
                          if (
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey ||
                            event.button !== 0
                          ) {
                            return
                          }
                          event.preventDefault()
                          submitLine(step.command)
                        }}
                      >
                        {step.label}
                      </a>
                    ) : (
                      <button
                        key={step.command}
                        type="button"
                        className={styles.step}
                        onClick={() => submitLine(step.command)}
                      >
                        {step.label}
                      </button>
                    ),
                  )}
                </div>
                <p className={styles.welcomeHint}>
                  or just type — try{' '}
                  <button
                    type="button"
                    className={styles.hintCmd}
                    onClick={() => submitLine('ls')}
                  >
                    ls
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    className={styles.hintCmd}
                    onClick={() => submitLine('neofetch')}
                  >
                    neofetch
                  </button>
                  , or ask a question
                </p>
              </section>
            ) : null}

            {entries.map((entry) => (
              <div
                key={entry.id}
                data-entry-id={entry.id}
                className={styles.entry}
                aria-busy={entry.kind === 'chat-reply' && entry.streaming ? true : undefined}
              >
                {entry.kind === 'command' ? (
                  <>
                    <div className={styles.echo}>
                      <Prompt cwd={entry.cwd} />
                      <span className={styles.echoInput}>{entry.input}</span>
                    </div>
                    <OutputView nodes={entry.output} />
                  </>
                ) : null}
                {entry.kind === 'log' ? <OutputView nodes={entry.output} /> : null}
                {entry.kind === 'ask' ? (
                  <AskPrompt
                    text={entry.text}
                    active={pendingAsk?.id === entry.id}
                    resolved={entry.resolved}
                    onYes={() => resolveAsk(true)}
                    onNo={() => resolveAsk(false)}
                  />
                ) : null}
                {entry.kind === 'chat-user' ? <ChatQuestion text={entry.text} /> : null}
                {entry.kind === 'chat-reply' ? (
                  <ChatReply
                    agent={entry.agent}
                    text={entry.text}
                    tools={entry.tools}
                    streaming={entry.streaming}
                    error={entry.error}
                  />
                ) : null}
              </div>
            ))}

            {agent ? (
              <div
                className={`${styles.chatBox} ${
                  agent === 'codex' ? styles.agentCodex : styles.agentClaude
                }`}
              >
                <div className={styles.chatLabel}>
                  <span className={styles.agentBadge}>
                    <span className={styles.agentGlyph} aria-hidden>
                      {AGENTS[agent].sigil}
                    </span>
                    {AGENTS[agent].label}
                  </span>
                </div>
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
                    aria-label={`Ask ${agent} a question`}
                    onChange={(event) => {
                      lastListed.current = null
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
            ) : (
              <div className={styles.inputRow}>
                <Prompt cwd={cwd} />
                <div className={styles.inputWrap}>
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
                      lastListed.current = null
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
            )}
          </div>
          </div>

          {openFile && app?.app === 'nano' ? (
            <NanoPane key={openFile.path} file={openFile} onClose={closeApp} />
          ) : null}
        </main>

        <div
          className={`${styles.hintbar} ${
            agent ? (agent === 'codex' ? styles.agentCodex : styles.agentClaude) : ''
          }`}
        >
          {agent ? (
            <>
              <span className={styles.hintStatus}>
                <span className={styles.hintAgent}>
                  {AGENTS[agent].sigil} {agent}
                </span>{' '}
                — ask about Haseeb · esc / exit to leave
              </span>
              <button type="button" className={styles.hintExit} onClick={exitChat}>
                exit
              </button>
            </>
          ) : (
            <>
              <span className={styles.hintChips}>
                {HINT_CHIPS.map((chip) => (
                  <button
                    key={chip.command}
                    type="button"
                    className={styles.hintChip}
                    onClick={() => submitLine(chip.command)}
                  >
                    {chip.label}
                  </button>
                ))}
              </span>
              <span className={styles.hintKeys}>Tab completes · ↑↓ history</span>
            </>
          )}
        </div>
      </div>

      {openFile && app?.app === 'code' ? (
        <CodeWindow
          file={openFile}
          siblings={openFileDir}
          theme={theme}
          placement={app.placement}
          onClose={closeApp}
          onOpenFile={(path) =>
            setAppState({ app: 'code', path, placement: app.placement })
          }
        />
      ) : null}
      </div>

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement ? <span key={announcement.id}>{announcement.text}</span> : null}
      </div>
    </TerminalActionsContext.Provider>
  )
}

function AskPrompt({
  text,
  active,
  resolved,
  onYes,
  onNo,
}: {
  text: string
  active: boolean
  resolved?: 'yes' | 'no'
  onYes: () => void
  onNo: () => void
}) {
  return (
    <div className={styles.ask}>
      <div className={styles.askEcho}>
        <span className={styles.askSigil} aria-hidden>
          ?
        </span>
        <span className={styles.askText}>{text}</span>
      </div>
      <div className={styles.askLine}>
        <span className={styles.askMessage}>
          that looks like a question for claude — ask it?{' '}
          {active ? (
            <span className={styles.askKeys}>[Y/n]</span>
          ) : (
            <span className={styles.askResolved}>
              {resolved === 'yes' ? '→ asked claude' : '— dismissed'}
            </span>
          )}
        </span>
        {active ? (
          <span className={styles.askButtons}>
            <button type="button" className={styles.askButton} onClick={onYes}>
              Y · ask claude
            </button>
            <button type="button" className={styles.askButton} onClick={onNo}>
              n · keep typing
            </button>
          </span>
        ) : null}
      </div>
    </div>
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
