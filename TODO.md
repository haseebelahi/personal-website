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

---

# v1 — launch haseebelahi.dev

Defined 2026-12-20 after a full review (code audit, prod build + Lighthouse, hands-on QA).

**Done means:** live on haseebelahi.dev (Vercel), chat safe in production, no known
high-severity bugs, a non-technical visitor gets the story in under 60 seconds on any
device, and a technical visitor sees why the terminal is worth trying.

## M8 — Correctness & safety
- [x] 8.1 Theme persists across reload (Terminal no longer overwrites the stored theme)
- [x] 8.2 Monaco shows the file clicked in its explorer
- [x] 8.3 `nano` takes keyboard focus when opened
- [x] 8.4 `/home` "use the terminal" CTA resets mode to terminal
- [x] 8.5 Small fixes: `nano` mobile min-width message, `rm -rf /` real filenames, ambiguous Tab prints once, 404 page links home + terminal, `/about.md` redirects to `/about`
- [x] 8.6 Chat: validate every history message (role user/assistant only, string, per-message + total caps)
- [x] 8.7 Chat: generic client errors, upstream detail logged server-side only
- [x] 8.8 Turnstile client widget on both chat surfaces; verify once per conversation
- [x] 8.9 Rate limit: atomic Upstash INCR+EXPIRE, trusted client IP on Vercel
- [x] 8.10 AI red lines (`lib/ai/prompt.ts`) — confirmed by Haseeb; record in SPEC

## M9 — First impression & UX
Terminal
- [x] 9.1 Boot to a welcome card (name, title, one-liner, clickable next steps), SSR-rendered; no `about.md` dump, no scrolling past the name
- [x] 9.2 Word commands `about` `projects` `experience` `contact`; question-like input offers "ask claude? (y)"
- [x] 9.3 Grouped `help` (Start here / Explore / Unix / Fun)
- [x] 9.4 Persistent, context-aware hint bar on all viewports; hints look like buttons
- [x] 9.5 Claude mode unmistakable: boxed input, status line, mobile exit chip, "back to zsh" on exit
- [x] 9.6 AI-opened windows don't cover the conversation
- [x] 9.7 Visible terminal window frame, width fitted to the 80-col text
- [x] 9.8 `?c=` deep links scroll to the start of the output

GUI
- [x] 9.9 Sans-serif body text (mono for headings, labels, tags)
- [x] 9.10 Hero: non-repeating tagline; About / Résumé / Get in touch CTAs
- [x] 9.11 One "this site is also a terminal" teaser card with a short looping demo
- [x] 9.12 Mobile header: scrollable nav with affordance, terminal switch visible
- [x] 9.13a Wider `/home` (960px), 3-up projects, header constrained to 1200px
- [x] 9.19 AI-opened files: rendered Preview tab by default (Source/Monaco lazy, one click away), compact docked mode (explorer collapsed, no minimap), equal-height centred two-pane split; overlay when too narrow
- [x] 9.20 Terminal popover on phones waits until the visitor scrolls past the hero
- [x] 9.18 One-time "this site is also a terminal" popover under the header terminal button (compact demo, open/later); accent dot until the terminal is tried; compact on mobile; analytics events
- [x] 9.13 Polish: project grid gap, tag contrast, replace the "Rust" suggested prompt

Mobile
- [x] 9.14 Phones default to the plain site when no stored preference

A11y & SEO
- [x] 9.15 Contrast ≥ 4.5:1, pinch-zoom allowed, `<main>` landmark, live region outside the input + announce completed replies, descriptive link text
  - [x] contrast tokens (all themes ≥ 4.5:1), pinch-zoom, labelled links — merged from v1/b-seo-docs
  - [x] `<main>` landmark + live region (D)
  - [x] Monaco theme faint colours (A)
  - [x] `/home` role-link underline (C)
- [x] 9.16 sitemap, robots, OG image, security headers (CSP report-only for now), `poweredByHeader: false`
- [x] 9.17 `SITE_URL` → `https://haseebelahi.dev`; rename `haseeb.sh`; meta description says Lahore

## M10 — Launch
- [x] 10.1 Résumé PDF at `public/haseeb-elahi-cv.pdf` (keeps the existing public URL working); `resume --pdf` points to it
- [x] 10.2 Real README, SPEC synced to the code, remove boilerplate/stray files, wire bundle budget into `check`
- [x] 10.3 Haseeb: OpenRouter hard credit cap, Turnstile keys, Upstash via Vercel Marketplace
- [ ] 10.4 GitHub `haseebelahi/personal-website` (holds the old Netlify site at 86c7fc3). Decided: preserve old site in its own branch, force-push this repo to `main`. Order:
  1. Push the old `main` (86c7fc3) to a `legacy-netlify-site` branch
  2. In Netlify: stop auto-deploys or set its production branch to `legacy-netlify-site` (so the force-push doesn't rebuild the live site)
  3. Force-push this repo to `main` (with lease on 86c7fc3)
  4. Create the Vercel project from `main`, set env vars, verify on the `*.vercel.app` URL
  5. Point haseebelahi.dev DNS at Vercel; then retire the Netlify site
- [x] 9.21 Plain site at `/`, terminal at `/terminal` (`/home` → `/`, `/?c=` → `/terminal?c=`); labelled "Open terminal" button; CSP report-only without `upgrade-insecure-requests`
- [x] 10.5 Post-deploy smoke: Lighthouse, chat, rate-limit trip, analytics events (vercel.app run done: all green except chat, which automation can't pass through Turnstile; needs one manual message)

## Deferred to v1.1
- [x] Braille portrait for `neofetch` (O6); photo on `/` and `/about`; photo as JSON-LD Person.image
- [x] Light-theme terminal framing (warm paper frame, light Monaco theme)
- [x] Shell: `oldpwd` within one line, completion after `;`/`&&`, per-command `complete()` hooks
- Tests for chat route and components
- [x] JSON-LD (Person + WebSite on `/`, SoftwareSourceCode on projects)
- CSS render-blocking / legacy polyfills: investigated, not worth it (`cssChunking` saved ~1.8 KB on `/` but cost `/terminal` the same; Next ships its 14 KiB polyfill module regardless of browserslist)
- [x] Distinct `codex` styling, Monaco unsaved-changes prompt
- [x] Own favicon (`>_`)
- Chat cost: pin `OPENROUTER_MODEL` and enable prompt caching for the ~6-7k-token system prompt (decide after a week of real usage on the OpenRouter dashboard); answer caching not planned
- Enforce the CSP (report-only showed zero violations at launch)
