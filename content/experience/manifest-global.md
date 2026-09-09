---
title: Manifest Global
role: Staff Engineer → Senior Staff Engineer
period: Apr 2024 — present
description: Setting technical direction across four EdTech brands, and making the engineering org AI-native.
order: 1
tags: [TypeScript, Ruby, Python, LLM agents, Platform]
---

# Manifest Global — Staff Engineer, now Senior Staff Engineer

**Apr 2024 — present**

Manifest Global is a Singapore-based education company. I work across its
brands — **Cialfo, BridgeU, Kaaiser and Explore** — on products used by
thousands of schools, counsellors and students. My role is technical direction,
architecture and tooling, and influencing how the team builds.

## AI-native engineering enablement

Leading the shift to an AI-native engineering practice. Piloted a
**parallel-agent orchestration platform** and got every developer onboarded and
actually using it, and maintain a shared, reusable **skills library** so coding
agents follow consistent, codebase-aware playbooks instead of improvising per
developer.

Also the unglamorous part: managing model access and per-seat budgets across the
team's AI tooling, and evaluating open-source and self-hosted models as cheaper
substitutes for frontier models on the simpler jobs.

## AI in the product

- **Document processing agents** — automated document checking, stamping and
  data extraction. Used across multiple teams.
- **A support agent that proposes rather than executes.** It triages tickets,
  investigates code and data, and produces a remediation package a human
  approves. I built the typed, **tenant-scoped data-access layer** it runs on,
  which is the part that makes it safe to point at production data.
- **Agent observability** — traces bounded by declared retention with a
  scheduled pruner, because an agent platform without observability is a
  rumour, and one with unbounded traces is a storage bill.

## Platform architecture

- Driving a **cross-platform data unification strategy** so two separately-built
  products share one source of truth for reference data.
- Authored the design for a **service-to-service auth model** — layered service
  and user identity, short-lived signed JWTs, framework-level multi-tenancy
  enforcement.
- Delivered an engineering velocity dashboard with **DORA metrics** built in,
  used to track and improve delivery.
- Led a **Rails 4.2 → Rails 8 upgrade** on a decade-old codebase, done behind
  characterization specs so the migration was verifiable rather than hopeful.

## Hiring

Designed and ran the interview process for an **AI Agent Engineer** role,
including the system-design problem and the evaluation rubric.
