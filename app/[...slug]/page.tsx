import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'

import { Markdown } from '@/components/output/Markdown'
import { JsonLd } from '@/components/site/JsonLd'
import { SiteShell } from '@/components/site/SiteShell'
import { TerminalLink } from '@/components/site/TerminalLink'
import { allContentSlugs, findBySlug, getNavigation } from '@/lib/content'
import { contentJsonLd } from '@/lib/structured-data'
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
  // Files also generate their legacy `.md` path so it can redirect to the
  // canonical URL rather than fall through to a 404.
  return allContentSlugs().flatMap((slug) => {
    const node = findBySlug(slug)
    const params = [{ slug }]
    if (node && !isDir(node)) {
      params.push({ slug: [...slug.slice(0, -1), `${slug[slug.length - 1]}.md`] })
    }
    return params
  })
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
    openGraph: {
      title: `${title} — haseeb`,
      description,
      url: canonical,
      type: 'article',
      images: ['/opengraph-image'],
    },
  }
}

export default async function ContentPage({ params }: PageParams) {
  const { slug } = await params
  // `/about.md` is how the terminal names a file; the page lives at `/about`.
  const last = slug[slug.length - 1]
  if (last.endsWith('.md')) {
    const stripped = [...slug.slice(0, -1), last.slice(0, -3)]
    const target = findBySlug(stripped)
    if (target && !isDir(target)) permanentRedirect(`/${stripped.join('/')}`)
  }
  const node = findBySlug(slug)
  if (!node) notFound()

  const title = typeof node.meta.title === 'string' ? node.meta.title : node.name
  const jsonLd = contentJsonLd(slug, node)
  // The About page leads with the portrait; every other page is text only.
  const isAbout = slug.length === 1 && slug[0] === 'about'
  // Deep-links back into the shell with the equivalent command already run.
  const terminalHref = isDir(node)
    ? `/terminal?c=${encodeURIComponent(`ls ${node.path}`)}`
    : `/terminal?c=${encodeURIComponent(`cat ${node.path}`)}`

  return (
    <SiteShell nav={getNavigation()}>
      {jsonLd ? <JsonLd data={jsonLd} /> : null}
      <article className={styles.page}>
        <header className={styles.header}>
          <nav className={styles.breadcrumb}>
            <Link href="/">home</Link>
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

        {isAbout ? (
          <Image
            src="/haseeb.jpg"
            alt="Haseeb Elahi"
            width={160}
            height={160}
            sizes="160px"
            className={styles.portrait}
          />
        ) : null}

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
