---
title: Manifest Global
role: Staff Engineer → Senior Staff Engineer
period: Apr 2024 — present
description: Leading AI across engineering for four EdTech brands, in how teams build and in what the product does.
order: 1
tags: [TypeScript, Ruby, Python, LLM agents, Evals, Platform]
---

# Manifest Global — Staff Engineer, now Senior Staff Engineer

**Apr 2024 — present**

Manifest Global is a Singapore-based education company. I work across its
brands — **Cialfo, BridgeU, Kaaiser and Explore** — on products used by
thousands of schools, counsellors and students.

I lead all AI efforts in engineering. That covers **strategy, standards and
final policy**, for engineering workflows and for AI in the product. I also
build a good part of it myself.

## AI-native engineering

The aim is a **reliable software factory**: more developer productivity and
faster delivery, without quality paying for it.

- **Policy.** I set how coding agents are used across engineering: what they may
  do alone, what needs a person's approval, which models we use and what we
  spend on them.
- **A common way of working.** Every engineer and agent works from the same
  environment, playbooks and quality gates, so good practice doesn't depend on
  who, or what, wrote the code.
- **Adoption.** I took the engineering team from a pilot of parallel coding
  agents to every developer being onboarded.
- **Measurement.** An engineering velocity dashboard with **DORA metrics** and
  review times shows whether we are getting faster, and where work gets stuck.

## AI in the product

AI takes on repetitive judgement. People keep the decision.

- **The bar for release.** AI features show their evidence, say when they can't
  tell, and are evaluated against reviewed answers and past decisions.
- **Admissions operations.** AI reads student documents and checks eligibility
  against a course's requirements, so the team starts from a reasoned answer
  instead of a blank form.
- **Support.** An agent investigates code and data and **proposes a fix for a
  person to approve**. I built the tenant-scoped data-access layer that makes it
  safe to point at production data.

## Trusted data at scale

I lead the platform that uses agents to collect university admissions data from
official sources and keep it current: courses, entry requirements, fees,
deadlines and scholarships.

- **Evidence or nothing.** Code checks each quote a model gives against the
  source page. What can't be verified is withheld.
- **Built to run without heroics.** The system keeps what it learns about each
  source, so a refresh is routine and starts from what the last one learned.
- **Controlled release.** The data team reviews what changed and decides what
  goes live, and can turn it back off.

## Platform foundations

AI at this scale needs a platform that can carry it.

- Set the strategy for **one source of truth** for reference data across
  separately built products.
- Designed the **service-to-service auth model**: layered service and user
  identity, short-lived signed JWTs and framework-level multi-tenancy
  enforcement.
- Led the modernisation of the core platform, including a **Rails 4.2 → Rails 8
  upgrade** on a decade-old codebase, done behind characterization specs so it
  was verifiable rather than hopeful.

## Hiring

Designed and ran the interview process for an **AI Agent Engineer** role,
including the system-design problem and the evaluation rubric.
