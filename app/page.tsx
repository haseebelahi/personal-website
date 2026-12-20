import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'

import { JsonLd } from '@/components/site/JsonLd'
import { SiteShell } from '@/components/site/SiteShell'
import { TerminalTeaser } from '@/components/site/TerminalTeaser'
import { getFilesystem, getIdentity, getNavigation } from '@/lib/content'
import { homeJsonLd } from '@/lib/structured-data'
import { lookup } from '@/lib/vfs/resolve'
import { isDir, isFile, type VFile } from '@/lib/vfs/types'

import styles from './page.module.css'

/**
 * The plain-page home at `/`.
 *
 * Everything on it is read from `content/` frontmatter, so adding a project or
 * changing a job title updates this page, the terminal, `resume`, `neofetch`
 * and the assistant's briefing at the same time.
 */

export const metadata: Metadata = {
  title: 'Haseeb Elahi — Senior Staff Engineer',
  description:
    'Personal site of Haseeb Elahi, senior staff engineer in Lahore, Pakistan — projects, experience, writing and contact.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Haseeb Elahi — Senior Staff Engineer',
    description:
      'Senior staff engineer in Lahore, Pakistan, making engineering AI-native. Projects, experience, writing and contact.',
    url: '/',
    type: 'website',
    images: ['/opengraph-image'],
  },
}

/**
 * Drafted from `content/about.md` ("What I'm doing now") so the hero says what
 * he does rather than repeating the job title above it. Lives here because
 * `content/` is owned by the content pipeline; move to frontmatter if wanted.
 */
const TAGLINE =
  'Most of my focus is making engineering AI-native — building the agents, tooling and platform that let a team ship faster with AI.'

function filesIn(path: string): VFile[] {
  const node = lookup(getFilesystem(), path)
  if (!node || !isDir(node)) return []
  return node.children.filter(isFile)
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

export default function Home() {
  const nav = getNavigation()
  const identity = getIdentity()
  const projects = filesIn('/projects')
  const experience = filesIn('/experience')
  const current = experience[0]

  return (
    <>
      <JsonLd data={homeJsonLd()} />
      <SiteShell nav={nav}>
        <div className={styles.page}>
          <section className={styles.hero} data-terminal-hint-hero>
            <div className={styles.identity}>
              <Image
                src="/haseeb.jpg"
                alt="Haseeb Elahi"
                width={96}
                height={96}
                sizes="(max-width: 640px) 72px, 96px"
                className={styles.avatar}
              />
              <div className={styles.identityText}>
                <h1 className={styles.name}>Haseeb Elahi</h1>
                <p className={styles.role}>
                  {text(identity.role) ?? 'Engineer'}
                  {current ? (
                    <>
                      {' · '}
                      <Link href={`/${current.slug}`}>{text(current.meta.title)}</Link>
                    </>
                  ) : null}
                  {text(identity.location) ? (
                    <span className={styles.location}> · {text(identity.location)}</span>
                  ) : null}
                </p>
              </div>
            </div>
            <p className={styles.pitch}>{text(identity.tagline) ?? TAGLINE}</p>

            <div className={styles.heroActions}>
              <Link href="/about" className={styles.primary}>
                About me
              </Link>
              <a
                href="/haseeb-elahi-cv.pdf"
                className={styles.secondary}
                target="_blank"
                rel="noopener noreferrer"
              >
                Résumé
              </a>
              <Link href="/contact" className={styles.secondary}>
                Get in touch
              </Link>
            </div>

            {Array.isArray(identity.stack) ? (
              <ul className={styles.stack}>
                {identity.stack.map((item) => (
                  <li key={String(item)}>{String(item)}</li>
                ))}
              </ul>
            ) : null}
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              Projects
              <Link href="/projects" className={styles.more}>
                all →
              </Link>
            </h2>
            <div className={styles.cards}>
              {projects.map((project) => (
                <Link key={project.path} href={`/${project.slug}`} className={styles.card}>
                  <span className={styles.cardTitle}>{text(project.meta.title) ?? project.name}</span>
                  <span className={styles.cardBody}>{text(project.meta.description)}</span>
                  {Array.isArray(project.meta.tags) ? (
                    <span className={styles.tags}>
                      {project.meta.tags.map((tag) => (
                        <span key={String(tag)} className={styles.tag}>
                          {String(tag)}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>
              Experience
              <Link href="/experience" className={styles.more}>
                all →
              </Link>
            </h2>
            <ol className={styles.timeline}>
              {experience.map((role) => (
                <li key={role.path} className={styles.role}>
                  <span className={styles.period}>{text(role.meta.period)}</span>
                  <span className={styles.roleBody}>
                    <Link href={`/${role.slug}`} className={styles.roleTitle}>
                      {text(role.meta.title) ?? role.name}
                    </Link>
                    <span className={styles.roleName}>{text(role.meta.role)}</span>
                    <span className={styles.roleDescription}>{text(role.meta.description)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <TerminalTeaser />
        </div>
      </SiteShell>
    </>
  )
}
