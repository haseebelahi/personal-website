import 'server-only'

import { getFilesystem, getIdentity } from './content.ts'
import { lookup } from './vfs/resolve.ts'
import { isDir, isFile, type VFile, type VNode } from './vfs/types.ts'

/**
 * schema.org JSON-LD built from `content/` — the same source of truth the
 * pages, terminal and assistant use. Nothing here duplicates a value that
 * lives in frontmatter or the contact page.
 */

export function siteUrl(): string {
  return (process.env.SITE_URL ?? 'https://haseebelahi.dev').replace(/\/+$/, '')
}

export function siteName(): string {
  return new URL(siteUrl()).hostname
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

/** Display name from `about.md` frontmatter, falling back to its first H1. */
function personName(): string {
  const identity = getIdentity()
  const fromMeta = text(identity.name)
  if (fromMeta) return fromMeta
  const about = lookup(getFilesystem(), '/about.md')
  if (about && isFile(about)) {
    const heading = about.content.match(/^#\s+(.+)$/m)
    if (heading) return heading[1].trim()
  }
  return 'Haseeb Elahi'
}

/** External links listed on `content/contact.md`, in document order. */
export function contactLinks(): string[] {
  const node = lookup(getFilesystem(), '/contact.md')
  if (!node || !isFile(node)) return []
  const links = new Set<string>()
  for (const match of node.content.matchAll(/https?:\/\/[^\s)>]+/g)) {
    links.add(match[0])
  }
  return [...links]
}

/** The first (lowest `order`) file in `experience/` — his current employer. */
function currentEmployer(): VFile | undefined {
  const node = lookup(getFilesystem(), '/experience')
  if (!node || !isDir(node)) return undefined
  return node.children.filter(isFile)[0]
}

function postalAddress(location: string | undefined) {
  if (!location) return undefined
  const parts = location
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return undefined
  if (parts.length === 1) {
    return { '@type': 'PostalAddress', addressLocality: parts[0] }
  }
  return {
    '@type': 'PostalAddress',
    addressLocality: parts.slice(0, -1).join(', '),
    addressCountry: parts[parts.length - 1],
  }
}

export function personJsonLd() {
  const identity = getIdentity()
  const base = siteUrl()
  const name = personName()
  const location = text(identity.location)
  const employer = currentEmployer()
  const stack = Array.isArray(identity.stack) ? identity.stack.map(String) : undefined
  const sameAs = contactLinks()

  return {
    '@type': 'Person',
    '@id': `${base}/#person`,
    name,
    jobTitle: text(identity.role),
    description: text(identity.description) ?? text(identity.tagline),
    url: `${base}/`,
    image: {
      '@type': 'ImageObject',
      url: `${base}/opengraph-image`,
      width: 1200,
      height: 630,
    },
    ...(employer
      ? {
          worksFor: {
            '@type': 'Organization',
            name: text(employer.meta.title) ?? employer.name,
          },
        }
      : {}),
    ...(postalAddress(location) ? { address: postalAddress(location) } : {}),
    ...(sameAs.length ? { sameAs } : {}),
    ...(stack?.length ? { knowsAbout: stack } : {}),
  }
}

export function websiteJsonLd() {
  const base = siteUrl()
  return {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    name: siteName(),
    url: `${base}/`,
    inLanguage: 'en',
    publisher: { '@id': `${base}/#person` },
  }
}

/** JSON-LD for `/`: a Person plus the WebSite they publish. */
export function homeJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@graph': [personJsonLd(), websiteJsonLd()],
  }
}

/**
 * JSON-LD for a content page, when the frontmatter supports a useful type.
 * Project files have a `repo` (or live under `projects/`) → SoftwareSourceCode.
 * Files that carry a `datePublished` (individual writing posts) → BlogPosting.
 * Index pages with neither get `null` rather than invented data.
 */
export function contentJsonLd(slug: string[], node: VNode) {
  if (isDir(node) || slug.length === 0) return null
  const file: VFile = node
  const base = siteUrl()
  const url = `${base}/${slug.join('/')}`
  const title = text(file.meta.title) ?? file.name
  const description = text(file.meta.description)
  const author = {
    '@type': 'Person',
    '@id': `${base}/#person`,
    name: personName(),
    url: `${base}/`,
  }
  const repo = text(file.meta.repo)
  const datePublished = text(file.meta.datePublished)

  if (slug[0] === 'projects' || repo) {
    const tags = Array.isArray(file.meta.tags) ? file.meta.tags.map(String) : []
    return {
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: title,
      description,
      url,
      ...(repo ? { codeRepository: repo } : {}),
      ...(tags.length ? { keywords: tags.join(', ') } : {}),
      author,
      isPartOf: { '@id': `${base}/#website` },
    }
  }

  if (datePublished) {
    return {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: title,
      description,
      datePublished,
      url,
      mainEntityOfPage: url,
      author,
      isPartOf: { '@id': `${base}/#website` },
    }
  }

  return null
}

/** Serialised safely for a <script type="application/ld+json">: `<` → \u003c. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
