---
title: Manifest Global
role: Staff Engineer → Senior Staff Engineer
period: Apr 2024 — present
description: Building AI systems and automation for four EdTech brands, and guiding architecture and AI across engineering.
order: 1
tags: [AI agents, LLM evaluation, Process automation, System architecture, TypeScript, Ruby, Python]
---

# Manifest Global — Staff Engineer, now Senior Staff Engineer

**Apr 2024 — present**

Manifest Global is a Singapore-based education company. I work across its
brands — **Cialfo, BridgeU, Kaaiser and Explore** — on products used by
thousands of schools, counsellors and students.

Most of my job is **hands-on**: designing, writing and shipping the systems
below. Alongside that I guide architecture and design decisions, look after AI
strategy and policy, and keep an eye on the overall health of engineering.

## AI-native engineering

The aim is a **reliable software factory**: more developer productivity and
faster delivery, without quality paying for it.

- **One environment for engineers and agents.** I built the shared setup,
  playbooks and guardrails, so good practice doesn't depend on who, or what,
  wrote the code.
- **Measurement.** I built and run the engineering velocity dashboard. **DORA
  metrics** and review times show whether we are getting faster, and where work
  gets stuck.
- **Adoption.** I piloted parallel coding agents and got every developer
  onboarded.
- **Policy.** I help our teams decide what agents may do alone, what needs a
  person's approval, and which models are worth paying for.

## AI in the product

AI takes on repetitive judgement. People keep the decision.

- **Admissions operations.** I build the AI that reads student documents and
  checks eligibility against a course's requirements, so the team starts from a
  reasoned answer instead of a blank form.
- **Support.** An agent investigates code and data and **proposes a fix for a
  person to approve**. I built the tenant-scoped data-access layer that makes it
  safe to point at production data.
- **Evaluation.** Changes are tested against reviewed answers and past
  decisions. The AI shows its evidence and says when it can't tell.

## Process automation

The work is in **drawing the line between agentic and deterministic systems**.
Agents alone are flexible, but costly and hard to predict. Code alone is cheap
and dependable, but stops at the first case nobody planned for.

- **Agents where judgement is needed.** They read, interpret and deal with the
  cases that don't fit a rule.
- **Code where the answer must be the same every time.** Rules, checks and
  final actions stay deterministic, which keeps results reliable and model
  spend low.
- **Where it runs.** I help build the engine that **processes and submits
  student applications**, core technology for Manifest, and automate manual
  steps across our internal operations.

## Trusted data at scale

I build and lead the platform that uses agents to collect university admissions
data from official sources and keep it current: courses, entry requirements,
fees, deadlines and scholarships.

- **Evidence or nothing.** Code checks each quote a model gives against the
  source page. What can't be verified is withheld.
- **Built to run without heroics.** The system keeps what it learns about each
  source, so a refresh is routine and starts from what the last one learned.
- **Controlled release.** I built the path into the product, where the data team
  reviews what changed, decides what goes live, and can turn it back off.

## Architecture and engineering health

- **Oversight.** I review and guide the architecture and design decisions our
  teams are making.
- **Health.** I look after how engineering is doing overall, including security
  and efficiency, and plan for what we will need next.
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
