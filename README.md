# haseebelahi.dev

Personal website of Haseeb Elahi. The plain site lives at `/`, with
server-rendered content pages at `/about`, `/projects`, etc. The same content
also powers a custom React terminal at `/terminal` — type `ls`, `cat about.md`,
`code`, `resume`, `claude` — with shareable command deep links
(`/terminal?c=projects`). The same `content/*.md` files feed the terminal, the
pages, the AI assistant's briefing and the sitemap.

## Stack

- **Next.js 16** (App Router, React 19, TypeScript), deployed on **Vercel**
- **Plain CSS** with custom-property theme tokens (dark / light / retro) and
  JetBrains Mono via `next/font`
- **marked** for markdown, **Monaco** (lazy-loaded) for the `code` window
- **OpenRouter** for the `claude` assistant (`/api/chat`, NDJSON streaming)
- **Upstash-compatible Redis** for rate limits (optional; in-memory fallback)
- **Cloudflare Turnstile** for the chat gate (optional; skipped when unset)
- **Vercel Analytics** (cookieless; no-op outside Vercel)

## Run

```bash
npm ci
npm run dev        # http://localhost:3000
npm run build
npm run start
npm run lint       # eslint
npm test           # node --test (lib/**/*.test.ts)
npm run check      # tsc --noEmit + lint + tests + bundle budget (run build first)
npm run budget     # bundle budget check against .next
```

## Environment

Copy `.env.example` to `.env.local`; all variables are optional for local work.

| Variable | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | Required for `claude` / `codex`. Set a hard credit cap on the key. |
| `OPENROUTER_MODEL` | Optional model override; defaults to `openrouter/auto`. |
| `SITE_URL` | Public origin for metadata, OG, sitemap, robots; defaults to `https://haseebelahi.dev`. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Turnstile site key (omit to disable the widget). |
| `TURNSTILE_SECRET_KEY` | Turnstile secret key (omit to skip verification). |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | Shared rate-limit store (`KV_REST_API_URL` / `_TOKEN` also accepted). Without it, an in-memory counter is used. |

## Content workflow

Edit the markdown files under `content/` (frontmatter drives titles, ordering,
the home page and `resume`). The directory tree **is** the terminal's virtual
filesystem — adding `content/projects/foo.md` makes it appear in `ls`, at
`/projects/foo`, in the sitemap, and in the assistant's context. No build step
or database is involved.

## Project layout

```
app/                 routes: plain site (/), terminal (/terminal), /[...slug],
                     /api/chat, sitemap, robots, opengraph-image, layout,
                     globals.css
components/          Terminal, output renderers, windows (Monaco, nano),
                     site chrome (SiteShell, ChatPanel, shared chat client)
lib/                 content loader + VFS, shell parser/commands, AI prompt/
                     tools/rate-limit/turnstile, mode preference
content/             markdown source of truth
public/              résumé PDF (haseeb-elahi-cv.pdf), favicon
scripts/             bundle budget check
```

## Deploy notes

- Deploy on Vercel (Node.js runtime for `/api/chat`). Set `SITE_URL` to
  `https://haseebelahi.dev` in production.
- Set `OPENROUTER_API_KEY` with a hard credit cap; optionally pin
  `OPENROUTER_MODEL`.
- Turnstile keys are optional but recommended in production; Upstash via the
  Vercel Marketplace is recommended so rate limits are shared across instances.
- Security headers (`next.config.ts`, incl. report-only CSP) and
  `poweredByHeader: false` apply to all routes.
- The résumé PDF lives at `public/haseeb-elahi-cv.pdf` so its public URL stays
  stable; `resume --pdf` points there.
