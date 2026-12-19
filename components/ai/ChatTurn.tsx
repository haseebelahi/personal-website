'use client'

import { AGENTS } from '@/lib/shell/commands/ai'
import type { AgentName } from '@/lib/shell/registry'

import { Markdown } from '../output/Markdown'
import type { ToolTrace } from './types'
import styles from './chat.module.css'

/** The visitor's own message, echoed with the chat prompt. */
export function ChatQuestion({ text }: { text: string }) {
  return (
    <div className={styles.question}>
      <span className={styles.questionSigil} aria-hidden>
        &gt;
      </span>
      <span className={styles.questionText}>{text}</span>
    </div>
  )
}

function toolLabel(trace: ToolTrace): string {
  return trace.path ? `${trace.name} ${trace.path}` : trace.name
}

export function ChatReply({
  agent,
  text,
  tools,
  streaming,
  error,
}: {
  agent: AgentName
  text: string
  tools: ToolTrace[]
  streaming: boolean
  error?: string
}) {
  const chrome = AGENTS[agent]

  return (
    <div className={`${styles.reply} ${agent === 'codex' ? styles.agentCodex : styles.agentClaude}`}>
      <div className={styles.replyHeader}>
        <span className={styles.assistantBadge}>
          <span className={styles.sigil} aria-hidden>
            {chrome.sigil}
          </span>
          {chrome.label}
        </span>
      </div>
      {tools.length > 0 ? (
        <div className={styles.tools}>
          {tools.map((trace, index) => (
            <div key={index} className={styles.tool}>
              <span className={styles.toolMark} aria-hidden>
                ⏺
              </span>
              {toolLabel(trace)}
            </div>
          ))}
        </div>
      ) : null}

      {text ? (
        <div className={styles.body}>
          <div className={styles.markdown}>
            <Markdown source={text} />
          </div>
        </div>
      ) : null}

      {/* Something has to move while the first token is in flight. */}
      {streaming && !text && !error ? (
        <div className={styles.thinking}>
          <span className={styles.dots}>
            <i />
            <i />
            <i />
          </span>
        </div>
      ) : null}

      {error ? <div className={styles.error}>{error}</div> : null}
    </div>
  )
}
