---
title: Manifest Global
role: Staff Engineer → Senior Staff Engineer
period: Apr 2024 — present
description: Setting technical direction across four EdTech brands, and making the engineering org AI-native.
order: 1
tags: [TypeScript, Ruby, Python, LLM agents, Evals, Platform]
---

# Manifest Global — Staff Engineer, now Senior Staff Engineer

**Apr 2024 — present**

Manifest Global is a Singapore-based education company. I work across its
brands — **Cialfo, BridgeU, Kaaiser and Explore** — on products used by
thousands of schools, counsellors and students. My role is technical direction,
architecture and tooling, and influencing how the team builds.

## Agent-run data platform

I lead the engineering of a platform that collects university admissions data
from official websites: course lists, entry requirements, fees, intakes,
deadlines and scholarships.

- **Evidence or nothing.** A model may propose a value, but code checks that the
  quote behind it is really on the page. What can't be verified is withheld,
  with the reason recorded.
- **Refreshes are repeatable.** What the system learns about each site is kept
  in a versioned knowledge base, so the next run re-reads and compares instead
  of starting again. Unchanged pages cost no model calls, and a fix only counts
  if the next run reproduces it with nobody helping.
- **People stay in control of what goes live.** I built the path into the
  product too: matching courses to our catalogue, comparing old and new values
  side by side, and switching data on one group of fields at a time. Every
  switch can be turned back off, and each change keeps its history.

## AI in the product

- **Eligibility checking.** Compares a student's documents with a course's
  entry requirements and shows the operations team the result, the reasons and
  the source. Where it can't tell, it says so. Rule changes are
  tested against past decisions.
- **Document understanding.** Sorts uploads by type, splits files that hold
  several documents, and extracts marks, test scores and identity fields.
  Changes are scored on reviewed answer keys, with a held-out set kept apart
  from tuning.
- **A support agent that proposes rather than executes.** It triages tickets,
  investigates code and data, and produces a remediation package a human
  approves. I built the typed, **tenant-scoped data-access layer** it runs on,
  which is the part that makes it safe to point at production data.
- **Agent observability.** Traces are bounded by declared retention with a
  scheduled pruner, because an agent platform without observability is a
  rumour, and one with unbounded traces is a storage bill.

## Product work

- **Course pages and deadlines** built on the new data: ways in for each
  qualification, English requirements, and upcoming deadlines for every region.
- **Editing tools for the data team**, who can now manage courses, intakes, fees
  and requirements for a university in one place.
- **Report an issue**, built into the app: it records the screen and voice and
  attaches a redacted network log, so support starts with the evidence.

## AI-native engineering

- **A shared workspace** for engineers and their coding agents: one command to
  set up our main apps, sanitised development data, and an isolated copy of the
  code for each task.
- **Guardrails that travel with the code.** Git hooks and secret scanning apply
  the same way to a person and an agent, and agents get read-only access to
  production data. When the tooling gets in someone's way, the report is logged
  and I work through the list.
- Piloted a **parallel-agent orchestration platform**, got every developer
  onboarded, and maintain a **skills library** so coding agents follow the same
  codebase-aware playbooks.
- Manage model access and per-seat budgets, and evaluate cheaper models for the
  simpler jobs.

## Platform architecture

- **Moved two products into monorepos**, each joining a separate API and web
  repository.
- **Tightened the delivery pipeline:** production deploys use short-lived cloud
  credentials instead of stored keys, and repositories have named owners.
- Built and run the **engineering velocity dashboard**: DORA metrics, review
  wait times and pull-request outcomes.
- Traced 20-second hangs for users in mainland China to a **single blocked
  origin address**. The analytics made that address look healthy. Replacing
  it fixed the problem within the hour.
- Drove a **cross-platform data unification strategy** so separately built
  products share one source of truth for reference data.
- Authored the design for a **service-to-service auth model**: layered service
  and user identity, short-lived signed JWTs, framework-level multi-tenancy
  enforcement.
- Led a **Rails 4.2 → Rails 8 upgrade** on a decade-old codebase, done behind
  characterization specs so the migration was verifiable rather than hopeful.

## Hiring

Designed and ran the interview process for an **AI Agent Engineer** role,
including the system-design problem and the evaluation rubric.
