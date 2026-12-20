# haseebelahi.dev — Terminal Personal Site

A personal website for Haseeb Elahi. The plain site lives at `/` (server-rendered
content pages at `/about`, `/projects`, etc.); a terminal version lives at
`/terminal`, where visitors run commands (`ls`, `cat`, `code`, `claude`) to
explore the same content. Decision record from the design session.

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
| 9 | **AI powers** | **Tool use** — the model can drive the terminal | The genuinely novel part. `list_dir`, `read_file`, `open_editor` (server tools + one client action; no `print`). |
| 10 | **SEO** | SSR page per content file (`/projects/codegraph`) + shareable command URLs (`/terminal?c=cat+about.md`) | Crawlable, previewable, no-JS fallback, and links that boot into a demo. |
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
content/*.md ──runtime──> content loader (memoised in production)
                          ├──> terminal VFS (ls, cat, tree, code, nano)
                          ├──> SSR routes /[...slug]  (SEO, no-JS fallback)
                          └──> AI system prompt (built per request)

browser                          server
────────                         ──────
Terminal (React)                 /api/chat  (Node runtime, NDJSON stream)
  ├─ CommandRegistry               ├─ Turnstile verify → signed short-lived token
  ├─ RichOutput renderer           ├─ Upstash REST rate limit (per IP)
  ├─ WindowManager                 │    in-memory fallback when unset
  │    ├─ MonacoWindow (`code`)    ├─ OpenRouter via fetch
  │    └─ NanoPane (`nano`)        │    (OPENROUTER_MODEL, default openrouter/auto)
  └─ ChatSession (`claude`) ◄──── └─ tool loop → emits client actions
       │                              stream: NDJSON events
       └─ shared client (lib/ai/client.ts), also used by the plain site
```

- **Content loader:** reads `content/` at runtime; memoised in production,
  uncached in development so edits show up live. The same loader feeds sitemap
  and `[...slug]`.
- **AI route:** Node runtime, OpenRouter chat completions over `fetch`
  (OpenAI-shaped tool calls), streamed to the browser as newline-delimited JSON
  events (`text`, `tool`, `action`, `error`, `done`). The system prompt is
  assembled per request from `content/` plus surface-specific guidance.
- **Tool loop:** runs server-side; `list_dir` and `read_file` execute on the
  server, `open_editor` returns a client action the terminal already knows how
  to execute. The model cannot do anything the client can't already do. Safe
  by construction.
- **Abuse controls:** Cloudflare Turnstile (target design: verify once per
  conversation, then issue a signed short-lived token) · ~15 msgs/IP/hour
  (Upstash REST via `UPSTASH_REDIS_REST_*`, or `KV_REST_API_*`; in-memory
  fallback) · `max_tokens` 1024 · hard credit limit on the OpenRouter key ·
  system prompt refuses off-topic requests and encodes the red lines in
  `lib/ai/prompt.ts`.
- **Routes:** `/` is always the plain site (no mode or device redirect);
  `/terminal` is always the shell. `/home` permanently redirects to `/`, and
  old `/?c=…` deep links redirect to `/terminal?c=…`. The stored mode in
  `localStorage` is only a hint (nudge dot / one-time hint suppression).
- **Mobile:** the terminal degrades gracefully below 1024px (`code`/GUI
  windows refuse with an in-fiction "display too small" error); `nano`
  refuses below 420px. Phones get the plain site at `/` by default and can
  still open `/terminal`.
- **Security headers:** `next.config.ts` sets `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`,
  `Strict-Transport-Security`, `poweredByHeader: false`, and a
  `Content-Security-Policy-Report-Only` (self + Cloudflare Turnstile, inline
  scripts/styles, Monaco blob workers).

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
| O2 | **OpenRouter key** + hard credit cap configured. |
| O3 | **Vercel project** + `haseebelahi.dev` domain. |
| O4 | **Cloudflare Turnstile** site + secret keys (free). |
| ~~O5~~ | ~~**Résumé PDF.**~~ Done — `public/haseeb-elahi-cv.pdf`; `resume --pdf` points to it. |
| ~~O6~~ | ~~**Photo or logo** to convert to ASCII for `neofetch`.~~ Done — the 28×16 Braille portrait (56×64 dots, Atkinson-dithered, keyed background) in `lib/shell/portrait.ts` is shared by `neofetch` and the `Portrait` component on `/` and `/about`; generated by `scripts/generate-portrait.mjs` from `scripts/portrait-source.webp`. `public/haseeb.jpg` remains only as JSON-LD `Person.image`. |
| ~~O7~~ | ~~**`codex` behavior.**~~ Settled: same backend and model, different chrome only. |
| ~~O8~~ | ~~**AI red lines.**~~ Done — default red lines in `lib/ai/prompt.ts`, confirmed by Haseeb. |
