---
title: psx-portfolio-cli
description: A CLI that reads my broker's emails and turns them into a portfolio I can actually reason about.
order: 1
tags: [Python, SQLite, CLI]
repo: https://github.com/haseebelahi/psx-portfolio-cli
status: active
---

# psx-portfolio-cli

Tracking a Pakistan Stock Exchange portfolio properly, from the terminal.

My broker sends a confirmation email after every trade, with the actual numbers
in a PDF attachment. Nobody wants to retype that into a spreadsheet forever, so
this reads the emails, parses the PDFs, and keeps everything in a local SQLite
database.

## What it does

- Pulls daily confirmation emails from Gmail and **extracts transactions from
  the PDF attachments**, computing the net price per share
- Stores trades, dividends and deposits locally
- Scrapes **live prices** from the exchange, cached after market close
- A dashboard with P&L, cash balance, sector allocation, **CAGR and XIRR** —
  XIRR because irregular deposits make simple return figures a lie
- **Shariah compliance view** — debt ratio screening and dividend purification
  amounts, which no off-the-shelf tracker does
- Terminal charts for net liquidation value over time, and cumulative deposits
  against the KSE100
- Google Drive sync, so the same data follows me between machines

## Why it exists

Every portfolio tracker I tried either didn't know about the PSX, or couldn't
tell me the one thing I needed: how am I doing against the index, after my own
irregular deposits. And none of them handled Shariah screening.

The data stays on my machine, which is the other point.
