---
title: codegraph
description: A tree-sitter knowledge graph over any codebase, queried in under a millisecond.
order: 1
tags: [TypeScript, SQLite, tree-sitter]
repo: https://github.com/haseebelahi/codegraph
status: active
---

# codegraph

> **PLACEHOLDER** — verify these details before publishing (O1).

Every symbol, edge, and file in a repository, parsed with tree-sitter into a
SQLite knowledge graph. Reads are sub-millisecond, which means a coding agent
can ask structural questions — *what calls this?*, *what breaks if I change
it?* — instead of grepping and guessing.

## Why

`grep` finds text. It cannot tell you that a function is reached through a
React re-render, or that three callers pass a shape that a fourth does not.
A parsed graph can.

## How it works

1. tree-sitter parses every file into an AST
2. A resolver walks the AST emitting symbols and edges
3. Everything lands in SQLite with covering indexes
4. A file watcher keeps the index ~500ms behind your writes

## Notable bits

- Bridges **dynamic dispatch** — callbacks, JSX children, React re-renders —
  which is where naive call-graph tools give up
- Exposed over MCP, so agents query it directly
