# haseeb.sh — Terminal Personal Site

A personal website that presents as a shell. Visitors run commands (`ls`, `cat`,
`code`, `claude`) to explore content. Decision record from the design session.

---

## 1. Locked decisions

| # | Decision | Choice | Why |
|---|---|---|---|
| 1 | **Onboarding** | Auto-run boot sequence: fake boot log → `ls` → `cat about.md` → live prompt + hint line. Skippable on any keypress. | Zero clicks to content; teaches the interface by demonstrating it. Solves the "blinking cursor = bounce" risk. |
| 2 | **Terminal engine** | Custom React/DOM terminal (**not** xterm.js) | Forced by the rich-output decision (#5). Output can be arbitrary React, incl. floating windows. Cost: hand-roll history + tab-completion. |
| 3 | **GUI apps** | Draggable floating windows over a still-live terminal | Desktop-OS feel. See assumption A1 on scope. |
| 4 | **Editor** | Monaco, real editing, changes throwaway (no persistence) | Real highlighting/cursor/selection. Lazy-loaded on first `code` only. |
| 5 | **Output style** | Rich HTML — clickable filenames, live links, colored tags, thumbnails | Every rich element is somewhere a visitor can click. |
| 6 | **Shell depth** | Solid basics: history (↑/↓), tab-completion, `^C` `^L` `^A` `^E`, pipes to builtins, `&&`, quoted args, `--flags` | ~1 day; covers 99% of what visitors try. No env vars / redirection / job control. |
| 7 | **Content source** | Markdown in `content/` — the directory tree **is** the virtual filesystem | Single source of truth for `ls`, `cat`, `code`, SSR pages, and the AI system prompt. Site updates = editing markdown. |
| 8 | **AI persona** | Claude, briefed on Haseeb. Third person. | Honest framing, can say "ask him", can't put false words in your mouth, and the `claude` command name lands. |
| 9 | **AI powers** | **Tool use** — the model can drive the terminal | The genuinely novel part. `read_file`, `list_dir`, `open_editor`, `print`. |
| 10 | **SEO** | SSR page per content file (`/projects/codegraph`) + shareable command URLs (`/?c=cat+about.md`) | Crawlable, previewable, no-JS fallback, and links that boot into a demo. |
| 11 | **Stack** | Next.js App Router on Vercel. Upstash-compatible Redis for rate limits when configured, in-memory otherwise. | Lowest friction for SSR + a secret-holding streaming route. |
| 12 | **Theme** | Modern dark, Claude-Code-flavored: `#0d0d0e` bg, `#e8e6e3` fg, `#d97757` accent, JetBrains Mono | Reads as 2026, not nostalgia. Quietly signals the toolchain. |
| 13 | **AI model** | OpenRouter, `openrouter/auto` (env-overridable) | One key, any model. Auto has no fixed per-token price, so the hard credit limit on the key is the real spend cap. |
| 14 | **Mobile** | Shell + tap-to-run chips work. `code`/`nano` print an in-fiction "display too small" error. | Bulk of the value, fraction of the work. The error is charming, not broken. |
| 15 | **Extras** | `resume` (view + PDF), `neofetch`, `theme`, easter eggs (`sudo`, `rm -rf /`, `exit`, `vim`) | Highest delight-per-line in the project. |

## 2. Command surface

**Core:** `ls` `cd` `pwd` `cat` `tree` `clear` `help` `history` `whoami` `code` `nano` `claude` `open`
**Extras:** `resume` `neofetch` `theme` + easter eggs
**Aliases:** `codex` → same engine as `claude`, different window chrome (see O7)

## 3. Architecture

```
content/*.md ──build──> fs.json (tree + contents)
                          ├──> terminal VFS (ls, cat, tree, code, nano)
                          ├──> SSR routes /[...slug]  (SEO, no-JS fallback)
                          └──> AI system prompt (concatenated, build-time)

browser                          server
────────                         ──────
Terminal (React)                 /api/chat  (Edge, streaming)
  ├─ CommandRegistry               ├─ Turnstile verify (first msg)
  ├─ RichOutput renderer           ├─ Vercel KV rate limit (per IP)
  ├─ WindowManager                 ├─ Anthropic SDK, Haiku 4.5
  │    ├─ MonacoWindow (`code`)    └─ tool loop → emits client actions
  │    └─ NanoPane (`nano`)
  └─ ChatSession (`claude`) ◄──── SSE: text deltas + tool actions
```

**Tool-use safety model:** the loop runs server-side; tool *results* return to the
browser as actions the terminal already knows how to execute (`open_editor`,
`print`). The model cannot do anything the client can't already do. Safe by
construction.

**Abuse controls:** Cloudflare Turnstile before first message · ~15 msgs/IP/hour
in KV · `max_tokens` 1024 · monthly spend alert on the Anthropic key · system
prompt refuses off-topic requests.

## 4. Build order

- **M0 — Scaffold.** Next.js + Vercel, CSS custom-property theme tokens, JetBrains Mono, `content/` loader → `fs.json`.
- **M1 — Terminal core.** Parser (quotes, flags, pipes, `&&`), history, tab-completion, control keys, rich-output renderer, core fs commands.
- **M2 — First impression.** Boot sequence, `neofetch`, SSR content pages + meta/OG, `?c=` deep links.
- **M3 — Windows.** Single-window manager (drag, close, title bar), Monaco `code`, `nano` pane.
- **M4 — AI.** Streaming `/api/chat`, tool loop, Turnstile, KV rate limits, chat UI in terminal.
- **M5 — Extras.** `resume` + PDF, `theme`, easter eggs, mobile degradation.
- **M6 — Polish.** Keyboard a11y, bundle budget check, analytics.

Realistically ~2–3 weeks of evenings. M1 alone is a shippable site.

## 5. Assumptions to confirm

- **A1 — Window scope.** Build **one window at a time** first (drag + close + title bar; no resize, no minimize, no multi-window). Add more only if it still feels worth it. Full window manager is ~2–3 days and the likeliest source of jank.
- **A2 — `nano` ≠ `code`.** `nano` renders *inside* the terminal as a full-height text pane with the classic `^X Exit  ^O Write` footer — no Monaco, no window. Deliberate contrast with `code`.
- **A3 — No persistence.** No database, no guestbook, no saved edits. Reload resets everything. (Revisit only if you want a guestbook.)
- **A4 — Analytics.** Vercel Analytics, plus custom events for which commands people run. That data will tell you what to build next.

## 6. Open items — need Haseeb

| # | Item |
|---|---|
| ~~O1~~ | ~~**Content.**~~ Done — written from the CV, LinkedIn export and GitHub. See RESEARCH.md for sources and open questions. |
| O2 | **Anthropic API key** + spend alert configured. |
| O3 | **Vercel account** + domain choice. |
| O4 | **Cloudflare Turnstile** site + secret keys (free). |
| O5 | **Résumé PDF** for the `resume` command. |
| O6 | **Photo or logo** to convert to ASCII for `neofetch`. |
| ~~O7~~ | ~~**`codex` behavior.**~~ Settled: same backend and model, different chrome only. |
| O8 | **AI red lines.** What should it refuse — salary expectations, personal life, opinions on employers? Needs an explicit list for the system prompt. |
