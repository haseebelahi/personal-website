---
title: life-os
description: A self-hosted daily check-in that turns habits into a colour-coded calendar.
order: 3
tags: [Python, FastAPI, SQLite, PWA]
repo: https://github.com/haseebelahi/life-os
status: active
---

# life-os

A private daily check-in and habit calendar, for one person or a household.

It isn't a to-do app. You log your day once or twice, in under a minute, and it
becomes a heatmap where patterns and slippage are easy to see.

## What it does

- **Check-in** with one-thumb controls for times, checklists, choices, scales
  and notes. Saves as you go, and queues changes when you're offline
- **Calendar and insights:** a month heatmap, a strip per habit, and 7 and
  30-day completion
- **Driven by config.** Habits, targets and weekend rules live in a JSON file.
  Scores are computed when read, so changing a rule re-scores your history
- **Several people, separate logs.** Each person gets their own list and a PIN
- **Installs on a phone** as a PWA

## Notable bits

- **Missing is not failed.** An empty item on an open day stays blank. It only
  counts as missed once you close the day.
- **Small on purpose.** FastAPI, the standard library's SQLite and plain
  JavaScript. No framework, no build step, no ORM.
- **Your data stays yours.** It runs on a small personal server behind
  Tailscale, and your own habit list never goes into the repo.
