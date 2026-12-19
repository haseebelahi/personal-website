import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { Markdown } from '@/components/output/Markdown'
import { SiteShell } from '@/components/site/SiteShell'
import { TerminalLink } from '@/components/site/TerminalLink'
import { allContentSlugs, findBySlug, getNavigation } from '@/lib/content'
import { isDir } from '@/lib/vfs/types'

import styles from './page.module.css'

/**
 * The plain-page mirror of every content file.
 *
 * The terminal is invisible to crawlers and to link previews, so each file
 * also exists here: server-rendered, crawlable, shareable, and a working
 * fallback with JavaScript off.
 */

interface PageParams {
  params: Promise<{ slug: string[] }>
}

export const dynamicParams = false

export function generateStaticParams() {
  return allContentSlugs().map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: PageParams): Promise<Metadata> {
  const { slug } = await params
  const node = findBySlug(slug)
  if (!node) return {}

  const title = typeof node.meta.title === 'string' ? node.meta.title : node.name
  const description =
    typeof node.meta.description === 'string' ? node.meta.description : undefined
  const canonical = `/${slug.join('/')}`

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title: `${title} — haseeb`, description, url: canonical, type: 'article' },
  }
}

export default async function ContentPage({ params }: PageParams) {
  const { slug } = await params
  const node = findBySlug(slug)
  if (!node) notFound()

  const title = typeof node.meta.title === 'string' ? node.meta.title : node.name
  // Deep-links back into the shell with the equivalent command already run.
  const terminalHref = isDir(node)
    ? `/?c=${encodeURIComponent(`ls ${node.path}`)}`
    : `/?c=${encodeURIComponent(`cat ${node.path}`)}`

  return (
    <SiteShell nav={getNavigation()}>
      <article className={styles.page}>
        <header className={styles.header}>
          <nav className={styles.breadcrumb}>
            <Link href="/home">home</Link>
            {slug.map((segment, index) => (
              <span key={segment} className={styles.crumb}>
                <span className={styles.slash}>/</span>
                {index === slug.length - 1 ? (
                  <span aria-current="page">{segment}</span>
                ) : (
                  <Link href={`/${slug.slice(0, index + 1).join('/')}`}>{segment}</Link>
                )}
              </span>
            ))}
          </nav>
          <TerminalLink href={terminalHref} className={styles.openTerminal}>
            open in terminal ↗
          </TerminalLink>
        </header>

        {isDir(node) ? (
          <>
            <h1 className={styles.title}>{title}</h1>
            <ul className={styles.index}>
              {node.children
                .filter((child) => !child.name.startsWith('.'))
                .map((child) => (
                  <li key={child.path}>
                    <Link
                      href={`/${isDir(child) ? child.path.slice(1) : child.slug}`}
                      className={styles.indexLink}
                    >
                      {typeof child.meta.title === 'string' ? child.meta.title : child.name}
                    </Link>
                    {typeof child.meta.description === 'string' ? (
                      <p className={styles.indexDescription}>{child.meta.description}</p>
                    ) : null}
                  </li>
                ))}
            </ul>
          </>
        ) : (
          <Markdown source={node.content} />
        )}

      </article>
    </SiteShell>
  )
}
