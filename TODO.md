# Build TODO

Working through `SPEC.md` §4 milestone by milestone. `[x]` = done and verified.

## M0 — Scaffold ✅
- [x] 0.1 Next.js App Router + TypeScript project, git init
- [x] 0.2 Theme tokens (CSS custom properties) + JetBrains Mono
- [x] 0.3 `content/` markdown tree with placeholder copy
- [x] 0.4 Build-time content loader → virtual filesystem (`fs.json`)
- [x] 0.5 Verify: dev server boots, tokens applied, fs tree correct

## M1 — Terminal core ✅
- [x] 1.1 Command-line parser (quotes, flags, pipes, `&&`)
- [x] 1.2 VFS module (resolve paths, cwd, glob)
- [x] 1.3 Command registry + dispatch
- [x] 1.4 Rich output renderer (text / chips / links / tables)
- [x] 1.5 Terminal shell UI (scrollback, hidden input, prompt, caret)
- [x] 1.6 History (↑/↓) + tab-completion + control keys (^C ^L ^A ^E ^U ^W)
- [x] 1.7 Core commands: ls cd pwd cat tree clear help history whoami open
- [x] 1.8 Verify: run every command, pipes, completion, no console errors

## M2 — First impression ✅
- [x] 2.1 Boot sequence (typed, skippable)
- [x] 2.2 `neofetch` with ASCII art
- [x] 2.3 SSR content pages `/[...slug]` + meta/OG tags
- [x] 2.4 `?c=` deep-link command execution
- [x] 2.5 Verify: view-source has real content, deep links work

## M3 — Windows ✅
- [x] 3.1 Window shell (drag, close, title bar, focus)
- [x] 3.2 `code` → lazy-loaded Monaco
- [x] 3.3 `nano` → in-terminal pane with ^X/^O footer
- [x] 3.4 Mobile: in-fiction "display too small" error
- [x] 3.5 Verify: drag, close, Monaco loads only on demand

## M4 — AI ✅
- [x] 4.1 `/api/chat` streaming route (Anthropic SDK, Haiku 4.5)
- [x] 4.2 Tool loop: read_file, list_dir, open_editor, print
- [x] 4.3 System prompt built from `content/` at build time
- [x] 4.4 Turnstile gate + Vercel KV per-IP rate limit
- [x] 4.5 `claude` / `codex` chat UI inside terminal
- [x] 4.6 Verify: streams, calls tools, rate limit trips

## M5 — Extras ✅
- [x] 5.1 `resume` (terminal view + PDF download)
- [x] 5.2 `theme` command + alternate palettes
- [x] 5.3 Easter eggs: sudo, rm -rf /, exit, vim
- [x] 5.4 Mobile command chips

## M6 — Polish ✅
- [x] 6.1 Keyboard a11y + screen-reader live region
- [x] 6.2 Bundle budget check
- [x] 6.3 Analytics + command events

## M7 — Simple mode ✅
- [x] 7.1 Shared streaming chat client, used by both terminal and panel
- [x] 7.2 Mode preference (localStorage) + pre-paint redirect on `/`
- [x] 7.3 Site chrome: header nav shared by home and content pages
- [x] 7.4 Designed home page at `/home`, built from content frontmatter
- [x] 7.5 `gui` command + persistent switch in the terminal title bar
- [x] 7.6 Chat panel on the simple site
- [x] 7.7 Verify: both modes, the switch, memory, SEO, mobile
