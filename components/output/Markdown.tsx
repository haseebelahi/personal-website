'use client'

import { marked } from 'marked'
import type { Token, Tokens } from 'marked'
import { Fragment, type ReactNode } from 'react'

import styles from './Markdown.module.css'

/**
 * Renders markdown as terminal output.
 *
 * Uses marked only as a lexer and maps tokens to our own elements, so the
 * result inherits the terminal's monospace grid and theme tokens instead of
 * arriving as generic HTML. Nothing here injects raw HTML.
 */

function inline(tokens: Token[] | undefined, keyPrefix: string): ReactNode {
  if (!tokens) return null
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`
    switch (token.type) {
      case 'strong':
        return (
          <strong key={key} className={styles.strong}>
            {inline((token as Tokens.Strong).tokens, key)}
          </strong>
        )
      case 'em':
        return (
          <em key={key} className={styles.em}>
            {inline((token as Tokens.Em).tokens, key)}
          </em>
        )
      case 'codespan':
        return (
          <code key={key} className={styles.codespan}>
            {(token as Tokens.Codespan).text}
          </code>
        )
      case 'link': {
        const link = token as Tokens.Link
        const external = /^https?:\/\//.test(link.href)
        return (
          <a
            key={key}
            href={link.href}
            className={styles.link}
            target={external ? '_blank' : undefined}
            rel={external ? 'noreferrer noopener' : undefined}
          >
            {inline(link.tokens, key)}
            {external ? <span className={styles.linkMark}>↗</span> : null}
          </a>
        )
      }
      case 'del':
        return <del key={key}>{inline((token as Tokens.Del).tokens, key)}</del>
      case 'br':
        return <br key={key} />
      case 'escape':
      case 'text': {
        const text = token as Tokens.Text
        // A text token can itself contain inline tokens (e.g. inside a list
        // item); prefer them so nested emphasis is not flattened.
        if (text.tokens?.length) return <Fragment key={key}>{inline(text.tokens, key)}</Fragment>
        return <Fragment key={key}>{text.text}</Fragment>
      }
      default:
        return (
          <Fragment key={key}>{'text' in token ? (token.text as string) : null}</Fragment>
        )
    }
  })
}

function block(token: Token, key: string): ReactNode {
  switch (token.type) {
    case 'heading': {
      const heading = token as Tokens.Heading
      const level = Math.min(heading.depth, 6)
      // A real heading element, not a styled div: the SSR mirror of this
      // content is what crawlers and screen readers read.
      const Tag = `h${level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
      const className = styles[`h${Math.min(level, 3)}` as 'h1' | 'h2' | 'h3']
      return (
        <Tag key={key} className={className}>
          <span className={styles.hashes} aria-hidden>
            {'#'.repeat(heading.depth)}
          </span>
          <span>{inline(heading.tokens, key)}</span>
        </Tag>
      )
    }
    case 'paragraph':
      return (
        <p key={key} className={styles.paragraph}>
          {inline((token as Tokens.Paragraph).tokens, key)}
        </p>
      )
    case 'blockquote':
      return (
        <blockquote key={key} className={styles.quote}>
          {(token as Tokens.Blockquote).tokens.map((child, index) =>
            block(child, `${key}-${index}`),
          )}
        </blockquote>
      )
    case 'list': {
      const list = token as Tokens.List
      // `ol` when ordered, so the numbering is structural rather than painted.
      const Tag = list.ordered ? 'ol' : 'ul'
      return (
        <Tag key={key} className={styles.list} start={list.ordered ? Number(list.start) || 1 : undefined}>
          {list.items.map((item, index) => (
            <li key={`${key}-${index}`} className={styles.item}>
              <span className={styles.bullet}>
                {item.task ? (item.checked ? '[x]' : '[ ]') : list.ordered ? `${index + 1}.` : '·'}
              </span>
              <span className={item.task && item.checked ? styles.done : undefined}>
                {item.tokens
                  // A task item carries a `checkbox` token; we draw the marker
                  // ourselves from `item.task`, so drop it.
                  .filter((child) => child.type !== 'checkbox')
                  .map((child, childIndex) =>
                    // List items wrap their content in a text or paragraph
                    // token; render it inline so items stay on one line.
                    child.type === 'text' || child.type === 'paragraph' ? (
                      <Fragment key={childIndex}>
                        {inline((child as Tokens.Text).tokens, `${key}-${index}-${childIndex}`)}
                      </Fragment>
                    ) : (
                      block(child, `${key}-${index}-${childIndex}`)
                    ),
                  )}
              </span>
            </li>
          ))}
        </Tag>
      )
    }
    case 'code':
      return (
        <pre key={key} className={styles.code}>
          <code>{(token as Tokens.Code).text}</code>
        </pre>
      )
    case 'hr':
      return <div key={key} className={styles.hr} />
    case 'space':
      return null
    default:
      return 'raw' in token ? (
        <p key={key} className={styles.paragraph}>
          {String(token.raw)}
        </p>
      ) : null
  }
}

export function Markdown({
  source,
  variant = 'terminal',
}: {
  source: string
  /**
   * `terminal` keeps the `#` markers and mono grid of shell output; `prose`
   * is the reading view used by the editor's Preview tab.
   */
  variant?: 'terminal' | 'prose'
}) {
  const tokens = marked.lexer(source)
  const className = variant === 'prose' ? `${styles.root} ${styles.prose}` : styles.root
  return (
    <div className={className}>
      {tokens.map((token, index) => block(token, `b${index}`))}
    </div>
  )
}
