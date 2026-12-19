import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'

import { contactLinks, contentJsonLd, homeJsonLd, serializeJsonLd } from './structured-data.ts'
import { findBySlug } from './content.ts'

test('contact links come from content/contact.md', () => {
  const links = contactLinks()
  assert.ok(links.includes('https://github.com/haseebelahi'))
  assert.ok(links.includes('https://www.linkedin.com/in/haseebelaahi/'))
  assert.ok(links.includes('https://dev.to/haseebelaahi'))
  assert.ok(links.includes('https://blog.haseebelahi.dev/'))
})

test('home JSON-LD is a Person plus a WebSite built from content', () => {
  const data = homeJsonLd() as { '@graph': Record<string, unknown>[] }
  const person = data['@graph'].find((n) => n['@type'] === 'Person')!
  const site = data['@graph'].find((n) => n['@type'] === 'WebSite')!
  assert.equal(person.name, 'Haseeb Elahi')
  assert.equal(person.jobTitle, 'Senior Staff Engineer')
  assert.equal((person.worksFor as { name: string }).name, 'Manifest Global')
  assert.equal((person.address as { addressLocality: string }).addressLocality, 'Lahore')
  assert.equal((person.address as { addressCountry: string }).addressCountry, 'Pakistan')
  assert.match(String((person.image as { url: string }).url), /\/opengraph-image$/)
  assert.ok((person.sameAs as string[]).length >= 4)
  assert.equal(site.name, 'haseebelahi.dev')
})

test('project pages emit SoftwareSourceCode with the repo', () => {
  const slug = ['projects', 'claudia']
  const node = findBySlug(slug)!
  const data = contentJsonLd(slug, node) as Record<string, unknown>
  assert.equal(data['@type'], 'SoftwareSourceCode')
  assert.equal(data.codeRepository, 'https://github.com/haseebelahi/claudia')
})

test('serializeJsonLd escapes < to prevent breaking out of the script tag', () => {
  assert.equal(serializeJsonLd({ x: '</script>' }), '{"x":"\\u003c/script>"}')
})

function jsonLdFromHtml(file: string): Record<string, unknown>[] {
  const html = readFileSync(file, 'utf8')
  const blocks = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
  ]
  assert.ok(blocks.length > 0, `no JSON-LD in ${file}`)
  return blocks.map((match) => JSON.parse(match[1]) as Record<string, unknown>)
}

const built = (page: string) => path.join(process.cwd(), '.next/server/app', page)

test(
  'built HTML for / carries parseable Person + WebSite JSON-LD',
  { skip: !existsSync(built('index.html')) && 'run npm run build first' },
  () => {
    const blocks = jsonLdFromHtml(built('index.html'))
    const graph = (blocks[0] as { '@graph'?: Record<string, unknown>[] })['@graph'] ?? []
    const types = graph.map((node) => node['@type'])
    assert.ok(types.includes('Person'))
    assert.ok(types.includes('WebSite'))
    const person = graph.find((node) => node['@type'] === 'Person')!
    assert.equal(person.name, 'Haseeb Elahi')
  },
)

test(
  'built HTML for a content page carries parseable SoftwareSourceCode JSON-LD',
  { skip: !existsSync(built('projects/claudia.html')) && 'run npm run build first' },
  () => {
    const blocks = jsonLdFromHtml(built('projects/claudia.html'))
    const data = blocks.find((block) => block['@type'] === 'SoftwareSourceCode')
    assert.ok(data, 'expected SoftwareSourceCode on /projects/claudia')
    assert.equal(data.codeRepository, 'https://github.com/haseebelahi/claudia')
  },
)
