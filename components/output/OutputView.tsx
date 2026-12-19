'use client'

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
      <pre className={`${styles.art} ${node.leftTone ? styles[`tone-${node.leftTone}`] : ''}`}>
        {node.left.join('\n')}
      </pre>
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
