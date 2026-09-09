---
title: Cialfo
role: Engineering Team Lead → Engineering Tech Lead (IC)
period: Mar 2022 — Apr 2024
description: Led one of six product engineering teams, then went back to IC to build.
order: 2
tags: [Ruby on Rails, Angular, PostgreSQL, AWS]
---

# Cialfo — Engineering Team Lead, then Tech Lead (IC)

**Mar 2022 — Apr 2024 · Singapore, then Pakistan**

Cialfo is a platform schools and students use to manage university
applications. I joined after already working on it for nine months as a
consultant, which meant I skipped the usual ramp-up.

## As Engineering Team Lead

Led one of six product engineering teams. Removing roadblocks, running sprints,
code review, and acting as the engineering point of contact for the customer
experience team — the last one matters more than it sounds, because it is how
you find out what is actually broken.

Shipped with the team: student dashboard experiences, security updates to
signup and login following an audit, a student resume builder, a preference-fit
questionnaire, and mobile-number login.

- **More than 80% of APIs built had an average duration under 500ms.**
- Set up an operations-excellence pipeline to drive down Rollbar errors and
  fix slow APIs.

I also started the company's **first dedicated platform team**, and through it:

- Delivered a **data-residency compliance** architecture change and the new
  service it required.
- Put a **database proxy** in front of Postgres to scale read queries across
  read replicas — **no application code changes**.
- **Cut page load time by 35%** as a quarterly goal.

## As Tech Lead (IC)

Stepped back from management for seventeen months to build. Less standing in
meetings, more solving problems.

- A phased **UX overhaul** — new and legacy navigation running side by side so
  customers could opt in before everyone moved. Shipping a redesign without a
  flag day.
- Built the internal workflow for **claiming and collecting student
  commissions** — directly attached to revenue, and a lot of integration work
  between external and internal systems.
- Fixed a **dynamic React form** that fell apart as field count grew. First time
  I'd worked in React: cut DOM nodes, limited re-renders, added virtualization
  and lazy rendering.
