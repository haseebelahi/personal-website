'use client'

import type { Span } from '@/lib/shell/output'

import { useTerminalActions } from './actions'
import styles from './output.module.css'

function toneClass(tone?: Span['tone']): string | undefined {
  if (!tone || tone === 'default') return undefined
  return styles[`tone-${tone}`]
}

export function SpanView({ span }: { span: Span }) {
  const actions = useTerminalActions()
  const className = [toneClass(span.tone), span.bold ? styles.bold : undefined]
    .filter(Boolean)
    .join(' ')

  if (span.href) {
    const external = /^https?:\/\//.test(span.href)
    return (
      <a
        href={span.href}
        className={`${className} ${styles.link}`}
        target={external ? '_blank' : undefined}
        rel={external ? 'noreferrer noopener' : undefined}
      >
        {span.text}
      </a>
    )
  }

  if (span.run) {
    const command = span.run
    return (
      <button
        type="button"
        className={`${className} ${styles.runnable}`}
        onClick={() => actions.run(command)}
        title={`run \`${command}\``}
      >
        {span.text}
      </button>
    )
  }

  return <span className={className || undefined}>{span.text}</span>
}

export function Lines({ lines }: { lines: Span[][] }) {
  return (
    <div className={styles.lines}>
      {lines.map((line, index) => (
        <div key={index} className={styles.line}>
          {line.length === 0 ? (
            // Preserve deliberate blank lines; an empty div would collapse.
            <>&nbsp;</>
          ) : (
            line.map((span, spanIndex) => <SpanView key={spanIndex} span={span} />)
          )}
        </div>
      ))}
    </div>
  )
}
