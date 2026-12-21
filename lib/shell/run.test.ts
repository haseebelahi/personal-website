import test from 'node:test'
import assert from 'node:assert/strict'

import type { VDir, VFile } from '../vfs/types.ts'
import { toText } from './output.ts'
import { runLine } from './run.ts'
import { createRegistry } from './commands/index.ts'
import type { ShellEffects, ShellEnv } from './registry.ts'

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
        file('codegraph.md', '/projects/codegraph.md', '# codegraph\nWritten in Rust and TypeScript.\nFast.'),
        file('site.md', '/projects/site.md', '# site\nNext.js and React.\nAlso fast.'),
      ],
    },
    file('about.md', '/about.md', '# About\nEngineer in Singapore.', {
      description: 'engineer in singapore',
    }),
  ],
}

interface Harness {
  run(input: string): Promise<{ text: string; code: number; cwd: string }>
  cleared: number
  opened: string[]
  left: number
  cwd: string
}

function harness(): Harness {
  const state = { cwd: '/', oldpwd: '/', cleared: 0, opened: [] as string[], left: 0 }
  const registry = createRegistry()

  const effects: ShellEffects = {
    setCwd(path) {
      state.oldpwd = state.cwd
      state.cwd = path
    },
    clearScreen() {
      state.cleared++
    },
    setTheme() {},
    openWindow() {},
    typeIntoPrompt() {},
    openUrl(url) {
      state.opened.push(url)
    },
    startChat() {},
    leaveTerminal() {
      state.left++
    },
  }

  const env: ShellEnv = {
    theme: 'dark',
    oldpwd: state.oldpwd,
    history: [],
    viewportWidth: 1280,
    guiMinWidth: 1024,
    startedAt: Date.now(),
  }

  return {
    async run(input: string) {
      const result = await runLine({
        input,
        cwd: state.cwd,
        root,
        env: { ...env, oldpwd: state.oldpwd },
        effects,
        registry,
      })
      return { text: toText(result.output), code: result.code, cwd: result.cwd }
    },
    get cleared() {
      return state.cleared
    },
    get opened() {
      return state.opened
    },
    get cwd() {
      return state.cwd
    },
    get left() {
      return state.left
    },
  }
}

test('ls lists the working directory', async () => {
  const sh = harness()
  const { text, code } = await sh.run('ls')
  assert.equal(code, 0)
  assert.deepEqual(text.split('\n'), ['projects', 'about.md'])
})

test('cd changes directory and affects later commands on the same line', async () => {
  const sh = harness()
  const { text, cwd } = await sh.run('cd projects && ls')
  assert.equal(cwd, '/projects')
  assert.deepEqual(text.split('\n'), ['codegraph.md', 'site.md'])
})

test('cd - returns to the previous directory', async () => {
  const sh = harness()
  await sh.run('cd projects')
  await sh.run('cd -')
  assert.equal(sh.cwd, '/')
})

test('cd - works within a single command line', async () => {
  const sh = harness()
  const { text, cwd } = await sh.run('cd projects && cd - && pwd')
  assert.equal(cwd, '/')
  assert.equal(text.split('\n').at(-1), '/')

  // And the directory swapped into OLDPWD is remembered afterwards.
  const next = await sh.run('cd - && pwd')
  assert.equal(next.text.split('\n').at(-1), '/projects')
  assert.equal(sh.cwd, '/projects')
})

test('cd into a file is an error', async () => {
  const sh = harness()
  const { text, code } = await sh.run('cd about.md')
  assert.equal(code, 1)
  assert.match(text, /not a directory/)
})

test('cat prints file content', async () => {
  const sh = harness()
  const { text } = await sh.run('cat about.md')
  assert.match(text, /Engineer in Singapore/)
})

test('cat expands globs across a directory', async () => {
  const sh = harness()
  const { text } = await sh.run('cat projects/*.md')
  assert.match(text, /codegraph/)
  assert.match(text, /Next\.js/)
})

test('cat on a directory explains itself', async () => {
  const sh = harness()
  const { text, code } = await sh.run('cat projects')
  assert.equal(code, 1)
  assert.match(text, /is a directory/)
})

test('pipes feed one command into the next', async () => {
  const sh = harness()
  const { text } = await sh.run('cat projects/*.md | grep -i rust')
  assert.equal(text, 'Written in Rust and TypeScript.')
})

test('a three-stage pipeline works', async () => {
  const sh = harness()
  const { text } = await sh.run('cat projects/*.md | grep -i fast | head -1')
  assert.equal(text, 'Fast.')
})

test('grep exits non-zero when nothing matches, which || can catch', async () => {
  const sh = harness()
  const miss = await sh.run('cat about.md | grep zzz')
  assert.equal(miss.code, 1)

  const fallback = await sh.run('cat about.md | grep zzz || echo "no match"')
  assert.equal(fallback.text, 'no match')
})

test('&& short-circuits on failure', async () => {
  const sh = harness()
  const { text } = await sh.run('cd nowhere && ls')
  assert.match(text, /no such file or directory/)
  assert.doesNotMatch(text, /about\.md/)
})

test('; runs both regardless', async () => {
  const sh = harness()
  const { text } = await sh.run('cd nowhere ; echo second')
  assert.match(text, /no such file or directory/)
  assert.match(text, /second/)
})

test('wc counts piped input', async () => {
  const sh = harness()
  const { text } = await sh.run('cat about.md | wc -l')
  assert.equal(text, '2')
})

test('an unknown command suggests a near match', async () => {
  const sh = harness()
  // A transposition, which is the typo people actually make — and the reason
  // the suggester uses optimal string alignment rather than Levenshtein.
  const { text, code } = await sh.run('pdw')
  assert.equal(code, 127)
  assert.match(text, /command not found/)
  assert.match(text, /did you mean `pwd`/)
})

test('a syntax error is reported without running anything', async () => {
  const sh = harness()
  const { text, code } = await sh.run("cat 'about.md")
  assert.equal(code, 2)
  assert.match(text, /unterminated single quote/)
})

test('clear asks the terminal to clear rather than printing', async () => {
  const sh = harness()
  const { text } = await sh.run('clear')
  assert.equal(text, '')
  assert.equal(sh.cleared, 1)
})

test('open resolves a content file to its page URL', async () => {
  const sh = harness()
  await sh.run('open projects/codegraph.md')
  assert.deepEqual(sh.opened, ['/projects/codegraph'])
})

test('tree renders a hierarchy and counts it', async () => {
  const sh = harness()
  const { text } = await sh.run('tree')
  assert.match(text, /├──|└──/)
  assert.match(text, /1 directories, 3 files/)
})

test('help lists commands and explains one', async () => {
  const sh = harness()
  const all = await sh.run('help')
  assert.match(all.text, /list directory contents/)
  assert.match(all.text, /Start here/)
  assert.match(all.text, /Explore/)
  assert.match(all.text, /Unix-y/)
  assert.match(all.text, /Fun/)
  assert.match(all.text, /easter eggs/)

  const one = await sh.run('help grep')
  assert.match(one.text, /usage: grep/)
})

test('exit and its aliases log out and leave the terminal', async () => {
  for (const word of ['exit', 'logout', 'quit']) {
    const sh = harness()
    const { text, code } = await sh.run(word)
    assert.equal(code, 0)
    assert.match(text, /logout/)
    assert.doesNotMatch(text, /Process completed/)
    assert.equal(sh.left, 0)
    await new Promise((resolve) => setTimeout(resolve, 400))
    assert.equal(sh.left, 1)
  }
})

test('help exit describes leaving for the plain site', async () => {
  const sh = harness()
  const { text } = await sh.run('help exit')
  assert.match(text, /return to the plain site/)
})
