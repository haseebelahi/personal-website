---
title: claudia
description: A Telegram bot that captures what I learned, not just what I read.
order: 2
tags: [TypeScript, Supabase, embeddings, LLM]
repo: https://github.com/haseebelahi/claudia
status: active
---

# claudia

> Capture what you've **learned**, not just what you've seen.

A personal knowledge assistant that lives in Telegram. I talk to it about
something I just worked out, and it extracts the structure instead of storing a
wall of text:

- the **problem** I hit
- the **solution** I landed on
- the **key learnings** worth remembering
- **tags**, and a **semantic embedding** for retrieval

All of it in a searchable database, so months later I can ask what I did about
a thing and get the answer rather than a vague feeling that I solved it once.

## Why

Bookmarks and note apps capture *inputs*. They're a list of things you meant to
understand. The useful artefact is the **conclusion** — what you now know that
you didn't before — and that only exists if something asks you for it while it's
fresh.

Built on OpenRouter and Supabase, with embeddings for search.
