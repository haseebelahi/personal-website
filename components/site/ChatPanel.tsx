'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import { streamChat, type ChatWireMessage } from '@/lib/ai/client'
import { Markdown } from '../output/Markdown'

import styles from './ChatPanel.module.css'

/**
 * The assistant, for visitors who never open the terminal.
 *
 * Same route, same model, same tools as `claude` — only the presentation
 * differs. Tool calls are shown, because a model looking things up is the
 * interesting part; `open_editor` becomes a link, since there is no editor
 * window to drive out here.
 */

interface Turn {
  role: 'user' | 'assistant'
  text: string
  tools: { name: string; path?: string }[]
  streaming: boolean
  error?: string
}

const SUGGESTIONS = [
  'What does he actually work on?',
  'Is he any good at Rust?',
  'What is the most interesting thing he built?',
]

export function ChatPanel({ onClose }: { onClose: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([])
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const history = useRef<ChatWireMessage[]>([])
  const conversationToken = useRef<string | undefined>(undefined)
  const inFlight = useRef<AbortController | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
    return () => inFlight.current?.abort()
  }, [])

  useEffect(() => {
    const element = scrollRef.current
    if (element) element.scrollTop = element.scrollHeight
  }, [turns])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const send = useCallback(
    async (question: string) => {
      const trimmed = question.trim()
      if (!trimmed || busy) return

      setValue('')
      setTurns((previous) => [
        ...previous,
        { role: 'user', text: trimmed, tools: [], streaming: false },
        { role: 'assistant', text: '', tools: [], streaming: true },
      ])

      const patch = (update: (turn: Turn) => Turn) => {
        setTurns((previous) =>
          previous.map((turn, index) => (index === previous.length - 1 ? update(turn) : turn)),
        )
      }

      history.current = [...history.current, { role: 'user', content: trimmed }]
      const controller = new AbortController()
      inFlight.current = controller
      setBusy(true)

      const { text, conversationToken: nextToken } = await streamChat({
        messages: history.current,
        conversationToken: conversationToken.current,
        surface: 'page',
        signal: controller.signal,
        onEvent(event) {
          switch (event.type) {
            case 'text':
              patch((turn) => ({ ...turn, text: turn.text + event.delta }))
              break
            case 'tool':
              patch((turn) => ({
                ...turn,
                tools: [...turn.tools, { name: event.name, path: event.path }],
              }))
              break
            case 'error':
              patch((turn) => ({ ...turn, error: event.message }))
              break
            default:
              break
          }
        },
      })

      if (nextToken) conversationToken.current = nextToken
      if (text) history.current = [...history.current, { role: 'assistant', content: text }]
      patch((turn) => ({ ...turn, streaming: false }))
      inFlight.current = null
      setBusy(false)
      inputRef.current?.focus()
    },
    [busy],
  )

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <aside
        className={styles.panel}
        role="dialog"
        aria-label="Ask about Haseeb"
        onClick={(event) => event.stopPropagation()}
      >
        <header className={styles.header}>
          <span className={styles.title}>
            <span className={styles.sigil} aria-hidden>
              ✦
            </span>
            Ask about Haseeb
          </span>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        <div className={styles.scroll} ref={scrollRef}>
          {turns.length === 0 ? (
            <div className={styles.intro}>
              <p>
                This is a model briefed on everything on this site — CV, projects, writing. It
                can look things up, and it will tell you when it does not know.
              </p>
              <div className={styles.suggestions}>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className={styles.suggestion}
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {turns.map((turn, index) =>
            turn.role === 'user' ? (
              <div key={index} className={styles.question}>
                {turn.text}
              </div>
            ) : (
              <div key={index} className={styles.answer} aria-busy={turn.streaming || undefined}>
                {turn.tools.length > 0 ? (
                  <div className={styles.tools}>
                    {turn.tools.map((tool, toolIndex) => (
                      <span key={toolIndex} className={styles.tool}>
                        ↳ {tool.name}
                        {tool.path ? ` — ${tool.path.replace(/^\//, '').replace(/\.md$/, '')}` : ''}
                      </span>
                    ))}
                  </div>
                ) : null}
                {turn.text ? <Markdown source={turn.text} /> : null}
                {turn.streaming && !turn.text && !turn.error ? (
                  <span className={styles.dots}>
                    <i />
                    <i />
                    <i />
                  </span>
                ) : null}
                {turn.error ? <p className={styles.error}>{turn.error}</p> : null}
              </div>
            ),
          )}
        </div>

        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault()
            void send(value)
          }}
        >
          <textarea
            ref={inputRef}
            className={styles.input}
            value={value}
            rows={1}
            placeholder="Ask anything…"
            aria-label="Your question"
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                void send(value)
              }
            }}
          />
          <button type="submit" className={styles.send} disabled={busy || !value.trim()}>
            {busy ? '…' : 'Ask'}
          </button>
        </form>
      </aside>
    </div>
  )
}
