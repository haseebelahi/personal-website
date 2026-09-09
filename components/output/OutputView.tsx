'use client'

import type { OutputNode } from '@/lib/shell/output'

import { Lines } from './Lines'
import { Listing } from './Listing'
import { Markdown } from './Markdown'
import styles from './output.module.css'

function Notice({ node }: { node: Extract<OutputNode, { kind: 'notice' }> }) {
  return (
    <div className={styles.notice}>
      <span className={styles[`tone-${node.tone}`]}>{node.text}</span>
      {node.hint ? <span className={styles.hint}>{node.hint}</span> : null}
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
