import test from 'node:test'
import assert from 'node:assert/strict'

import type { VDir, VFile } from '../../vfs/types.ts'
import { toText } from '../output.ts'
import { runLine } from '../run.ts'
import type { ShellEffects, ShellEnv } from '../registry.ts'
import { createRegistry } from './index.ts'

function file(name: string, path: string, content: string, meta = {}): VFile {
  return {
    kind: 'file',
    name,
    path,
    slug: path.slice(1).replace(/\.md$/, ''),
    ext: 'md',
    size: content.length,
    mtime: '2026-01-01T00:00:00Z',
    meta,
    content,
  }
}

const root: VDir = {
  kind: 'dir',
  name: '/',
  path: '/',
  size: 3,
  mtime: '2026-01-01T00:00:00Z',
  meta: {},
  children: [
    {
      kind: 'dir',
      name: 'projects',
      path: '/projects',
      size: 2,
      mtime: '2026-01-01T00:00:00Z',
      meta: {},
      children: [
        file('claudia.md', '/projects/claudia.md', '# claudia', {
          title: 'claudia',
          description: 'A Telegram bot for learned notes.',
          order: 1,
        }),
        file('site.md', '/projects/site.md', '# site', {
          title: 'this-site',
          description: 'A website that is a shell.',
          order: 2,
        }),
      ],
    },
    {
      kind: 'dir',
      name: 'experience',
      path: '/experience',
      size: 1,
      mtime: '2026-01-01T00:00:00Z',
      meta: {},
      children: [
        file('manifest.md', '/experience/manifest.md', '# Manifest', {
          title: 'Manifest Global',
          period: 'Apr 2024 — present',
          description: 'Setting technical direction.',
        }),
      ],
    },
    file('about.md', '/about.md', '# About\nEngineer in Lahore.', {
      description: 'engineer in lahore',
    }),
    file('contact.md', '/contact.md', '# Contact\nEmail me.'),
  ],
}

async function run(input: string) {
  const registry = createRegistry()
  const effects: ShellEffects = {
    setCwd() {},
    clearScreen() {},
    setTheme() {},
    openWindow() {},
    typeIntoPrompt() {},
    openUrl() {},
    startChat() {},
    leaveTerminal() {},
  }
  const env: ShellEnv = {
    theme: 'dark',
    oldpwd: '/',
    history: [],
    viewportWidth: 1280,
    guiMinWidth: 1024,
    startedAt: Date.now(),
  }
  return runLine({ input, cwd: '/', root, env, effects, registry })
}

test('about prints the about page', async () => {
  const result = await run('about')
  assert.equal(result.code, 0)
  assert.equal(result.output[0].kind, 'markdown')
  assert.match(toText(result.output), /Engineer in Lahore/)
})

test('contact prints the contact page', async () => {
  const result = await run('contact')
  assert.equal(result.code, 0)
  assert.match(toText(result.output), /Email me/)
})

test('projects lists names with their one-line descriptions', async () => {
  const result = await run('projects')
  assert.equal(result.code, 0)
  const text = toText(result.output)
  assert.match(text, /claudia/)
  assert.match(text, /A Telegram bot for learned notes\./)
  assert.match(text, /site/)
  assert.match(text, /A website that is a shell\./)
})

test('experience lists titles, periods and descriptions', async () => {
  const result = await run('experience')
  assert.equal(result.code, 0)
  const text = toText(result.output)
  assert.match(text, /Manifest Global/)
  assert.match(text, /Apr 2024 — present/)
  assert.match(text, /Setting technical direction\./)
})

test('word commands take no arguments', async () => {
  const result = await run('about extra')
  assert.equal(result.code, 1)
})

test('unknown multi-word input stays a calm command-not-found', async () => {
  const result = await run('xyz')
  assert.equal(result.code, 127)
  const notice = result.output[0]
  assert.equal(notice.kind, 'notice')
  if (notice.kind === 'notice') {
    assert.equal(notice.tone, 'warn')
    assert.match(notice.hint ?? '', /help/)
    assert.doesNotMatch(notice.hint ?? '', /did you mean/)
  }
})
