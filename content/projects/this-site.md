---
title: this-site
description: The site you are looking at — a personal website that presents as a shell.
order: 3
tags: [Next.js, React, TypeScript]
repo: https://github.com/haseebelahi/personal-website-haseeb
status: active
---

# this-site

You're looking at it.

A personal site that presents as a shell. There is no navigation bar; there is
a prompt. `ls` lists content, `cat` prints it, `code` opens it in an editor,
and `claude` is a model briefed on everything here that can drive the terminal
on your behalf.

## Why build it this way

A portfolio's job is to be evidence. A site that *is* a working shell — with a
parser, a virtual filesystem, tab-completion and a window manager — is better
evidence than a page that lists "React, TypeScript".

## Notable bits

- **No xterm.js.** The terminal is a custom React renderer, so command output
  can contain real components — clickable files, a Monaco window.
- **The content is the filesystem.** `content/` is a real directory of
  markdown; its tree literally becomes the VFS, the plain web pages behind every
  file, and the system prompt for `claude`. Editing a markdown file updates all
  three.
- **The model has tools.** `claude` can call `open_editor` and actually open a
  file in front of you. Tool results are actions the terminal already knows how
  to run, so the model can't do anything the client couldn't.
- **Monaco is self-hosted and lazy.** The initial page is ~206KB gzipped; the
  editor's 654KB only arrives if you run `code`.

Try `rm -rf /`.
