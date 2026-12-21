'use client'

import { AGENTS } from '@/lib/shell/commands/ai'
import type { OutputNode } from '@/lib/shell/output'

import { useTerminalActions } from './actions'
import { Lines } from './Lines'
import { Listing } from './Listing'
import { Markdown } from './Markdown'
import styles from './output.module.css'

function Hint({ text }: { text: string }) {
  const actions = useTerminalActions()
  const parts = text.split(/(`[^`]+`)/g)
  return (
    <span className={styles.hint}>
      {parts.map((part, index) => {
        if (part.length > 2 && part.startsWith('`') && part.endsWith('`')) {
          const command = part.slice(1, -1)
          return (
            <button
              key={index}
              type="button"
              className={styles.runnable}
              onClick={() => actions.run(command)}
              title={`run \`${command}\``}
            >
              {command}
            </button>
          )
        }
        return <span key={index}>{part}</span>
      })}
    </span>
  )
}

function Notice({ node }: { node: Extract<OutputNode, { kind: 'notice' }> }) {
  return (
    <div className={styles.notice}>
      <span className={styles[`tone-${node.tone}`]}>{node.text}</span>
      {node.hint ? <Hint text={node.hint} /> : null}
    </div>
  )
}

function Split({ node }: { node: Extract<OutputNode, { kind: 'split' }> }) {
  return (
    <div className={styles.split}>
      <pre
        className={`${styles.art} ${styles.artLight} ${
          node.leftTone ? styles[`tone-${node.leftTone}`] : ''
        }`}
      >
        {node.left.join('\n')}
      </pre>
      {node.leftInk ? (
        <pre
          className={`${styles.art} ${styles.artInk} ${
            node.leftTone ? styles[`tone-${node.leftTone}`] : ''
          }`}
        >
          {node.leftInk.join('\n')}
        </pre>
      ) : null}
      <Lines lines={node.right} />
    </div>
  )
}

function Art({ node }: { node: Extract<OutputNode, { kind: 'art' }> }) {
  return (
    <pre className={`${styles.art} ${node.tone ? styles[`tone-${node.tone}`] : ''}`}>
      {node.lines.join('\n')}
    </pre>
  )
}

function AgentWelcome({ node }: { node: Extract<OutputNode, { kind: 'agent' }> }) {
  const actions = useTerminalActions()
  const chrome = AGENTS[node.agent]
  return (
    <div
      className={`${styles.agentBox} ${
        node.agent === 'codex' ? styles.agentCodex : styles.agentClaude
      }`}
      role="group"
      aria-label={`${chrome.label} mode`}
    >
      <div className={styles.agentHeader}>
        <span className={styles.agentBadge}>
          <span className={styles.agentSigil} aria-hidden>
            {chrome.sigil}
          </span>
          <span className={styles.agentName}>{chrome.label}</span>
        </span>
        <span className={styles.agentBlurb}> — {node.blurb}.</span>
      </div>
      <p className={styles.agentHint}>
        It can read files here and open them for you. Click a question, or type your own below.
      </p>
      <div className={styles.agentExamples}>
        {node.examples.map((question) => (
          <button
            key={question}
            type="button"
            className={styles.agentExample}
            onClick={() => actions.run(question)}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  )
}

export function OutputNodeView({ node }: { node: OutputNode }) {
  switch (node.kind) {
    case 'lines':
      return <Lines lines={node.lines} />
    case 'listing':
      return <Listing entries={node.entries} long={node.long} />
    case 'markdown':
      return <Markdown source={node.source} />
    case 'art':
      return <Art node={node} />
    case 'split':
      return <Split node={node} />
    case 'notice':
      return <Notice node={node} />
    case 'agent':
      return <AgentWelcome node={node} />
  }
}

export function OutputView({ nodes }: { nodes: OutputNode[] }) {
  if (nodes.length === 0) return null
  return (
    <div className={styles.output}>
      {nodes.map((node, index) => (
        <OutputNodeView key={index} node={node} />
      ))}
    </div>
  )
}
