import test from 'node:test'
import assert from 'node:assert/strict'

import type { VDir, VFile } from './types.ts'
import {
  basename,
  dirname,
  expandGlob,
  isHidden,
  listChildren,
  lookup,
  normalizePath,
  resolvePath,
} from './resolve.ts'

function file(name: string, path: string): VFile {
  return {
    kind: 'file',
    name,
    path,
    slug: path.slice(1).replace(/\.md$/, ''),
    ext: 'md',
    size: 10,
    mtime: '2026-01-01T00:00:00Z',
    meta: {},
    content: `# ${name}`,
  }
}

function dir(name: string, path: string, children: (VDir | VFile)[]): VDir {
  return {
    kind: 'dir',
    name,
    path,
    size: children.length,
    mtime: '2026-01-01T00:00:00Z',
    meta: {},
    children,
  }
}

/** Mirrors the shape of the real content tree. */
const root = dir('/', '/', [
  dir('.secrets', '/.secrets', [file('todo.md', '/.secrets/todo.md')]),
  dir('projects', '/projects', [
    file('codegraph.md', '/projects/codegraph.md'),
    file('this-site.md', '/projects/this-site.md'),
  ]),
  file('about.md', '/about.md'),
  file('contact.md', '/contact.md'),
])

test('normalizePath collapses . .. and empty segments', () => {
  assert.equal(normalizePath('/a//b/./c'), '/a/b/c')
  assert.equal(normalizePath('/a/b/../c'), '/a/c')
  assert.equal(normalizePath('/'), '/')
})

test('.. cannot escape the root', () => {
  assert.equal(normalizePath('/../../etc/passwd'), '/etc/passwd')
  assert.equal(resolvePath('/', '../../..'), '/')
})

test('resolvePath treats ~ and empty as root', () => {
  assert.equal(resolvePath('/projects', '~'), '/')
  assert.equal(resolvePath('/projects', ''), '/')
  assert.equal(resolvePath('/projects', '~/about.md'), '/about.md')
})

test('resolvePath handles relative and absolute input', () => {
  assert.equal(resolvePath('/projects', 'codegraph.md'), '/projects/codegraph.md')
  assert.equal(resolvePath('/projects', '/about.md'), '/about.md')
  assert.equal(resolvePath('/projects', '..'), '/')
  assert.equal(resolvePath('/projects', './this-site.md'), '/projects/this-site.md')
})

test('basename and dirname', () => {
  assert.equal(basename('/projects/codegraph.md'), 'codegraph.md')
  assert.equal(basename('/'), '/')
  assert.equal(dirname('/projects/codegraph.md'), '/projects')
  assert.equal(dirname('/about.md'), '/')
  assert.equal(dirname('/'), '/')
})

test('lookup finds files, directories, and root', () => {
  assert.equal(lookup(root, '/')?.name, '/')
  assert.equal(lookup(root, '/about.md')?.name, 'about.md')
  assert.equal(lookup(root, '/projects')?.kind, 'dir')
  assert.equal(lookup(root, '/projects/codegraph.md')?.kind, 'file')
})

test('lookup returns null for missing paths and non-directory traversal', () => {
  assert.equal(lookup(root, '/nope.md'), null)
  assert.equal(lookup(root, '/about.md/deeper'), null)
})

test('hidden entries are excluded unless asked for', () => {
  assert.equal(isHidden('.secrets'), true)
  assert.deepEqual(
    listChildren(root).map((n) => n.name),
    ['projects', 'about.md', 'contact.md'],
  )
  assert.equal(listChildren(root, true).length, 4)
})

test('glob matches within a segment', () => {
  assert.deepEqual(expandGlob(root, '/', '*.md'), ['/about.md', '/contact.md'])
  assert.deepEqual(expandGlob(root, '/projects', '*.md'), [
    '/projects/codegraph.md',
    '/projects/this-site.md',
  ])
  assert.deepEqual(expandGlob(root, '/', 'projects/c*'), ['/projects/codegraph.md'])
})

test('? matches exactly one character', () => {
  assert.deepEqual(expandGlob(root, '/', 'about.m?'), ['/about.md'])
  assert.deepEqual(expandGlob(root, '/', 'about.m??'), [])
})

test('a plain glob does not match hidden entries, but a dotted one does', () => {
  assert.deepEqual(expandGlob(root, '/', '*'), ['/about.md', '/contact.md', '/projects'])
  assert.deepEqual(expandGlob(root, '/', '.*'), ['/.secrets'])
})

test('glob returns nothing when the directory part does not exist', () => {
  assert.deepEqual(expandGlob(root, '/', 'nope/*.md'), [])
})
