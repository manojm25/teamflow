# Roadmap: building TeamFlow, and growing from mid to senior

Each phase adds one architectural skill. Do the phases in order. Each ends with something you can show and explain in an interview.

**How to work through each phase:**
1. Read the "concepts" first. Look up anything unfamiliar before coding.
2. Write a short ADR for the main decision *before* building it.
3. Build it on a branch and open a pull request against `main`, even working alone. CI must pass.
4. Write tests that try to break it, especially across tenants and roles.
5. Update the README and the architecture diagram.

---

## ✅ Phase 1: Foundation (done)
Auth, organizations, memberships, roles, projects, tests, Docker, CI.

**Concepts to understand deeply** (read the code comments; you should be able to explain each one out loud):
- Authentication vs authorization; 401 vs 403 vs 404
- Multi-tenancy models (ADR 0002) and IDOR bugs
- JWT vs sessions; refresh-token rotation (ADR 0003)
- Why `createApp()` is separate from `server.ts`
- Cursor vs offset pagination
- Why indexes start with `orgId`

## ⬜ Phase 2: Tasks (your first solo module)
Build `modules/tasks` by following the `projects` pattern. Details: [learning/phase-2-tasks.md](learning/phase-2-tasks.md).
- Tasks belong to a project and an org, with a status, assignee, priority and due date.
- Readable ids like `WEB-42`, using an atomic counter per project (`findOneAndUpdate` + `$inc`).
- Kanban ordering: a "rank" so tasks can be reordered without rewriting every row.
- **Learn:** MongoDB transactions (run Mongo as a replica set), then replace the compensating delete in `createOrg` with a transaction.
- **Learn:** optimistic concurrency. Two people edit the same task: who wins? Look up `version` and HTTP 409.

## ⬜ Phase 3: Frontend
`apps/web`: React, Vite, TypeScript, TanStack Query and React Router. Deploy to GitHub Pages.
- Silent token refresh: on a 401, call `/refresh` once, retry the request, and queue any other requests in the meantime.
- Org switcher, a Kanban board with drag and drop, optimistic UI updates.
- **Learn:** CORS and cookies across domains, and code splitting.

## ⬜ Phase 4: Real-time and background jobs
- Socket.io with one room per org and per project; live board updates and presence.
- Redis adapter, so WebSockets work with more than one API instance.
- BullMQ queue plus a separate worker process for email invitations, digests and due-date reminders.
- **Learn:** at-least-once delivery, retries with backoff, idempotent jobs, dead-letter queues.
- **Learn:** the outbox pattern ("save + publish event" without losing either).

## ⬜ Phase 5: SaaS features
- Invitation links by email (signed, expiring tokens) instead of "user must already exist".
- An audit log: who did what, when, emitted as domain events.
- File attachments via pre-signed S3 or R2 upload URLs (the file never passes through your API).
- Stripe subscriptions in test mode: webhooks, idempotency keys, plan limits (free = 3 projects).
- Per-tenant rate limits with Redis.

## ⬜ Phase 6: Production-grade
- Deploy the API (Render, Railway or Fly) and the database (Atlas). CD from GitHub Actions on merge to `main`.
- Error tracking (Sentry), metrics, and request tracing using the request id that's already there.
- OpenAPI docs generated from the Zod schemas.
- Load test with k6, find the slow query, fix it with an index, and write up the before and after numbers.
- Security pass: OWASP Top 10 checklist, dependency scanning (Dependabot), secret scanning.
- Seed script and a public demo account for recruiters.

---

## What separates senior from mid (practice these throughout)

| Mid-level | Senior |
|---|---|
| Makes it work | Makes it work, keeps it working, and lets others change it safely |
| Picks a tool | Compares 2–3 options, writes down the trade-off (ADRs) |
| Tests the happy path | Tests how it breaks: permissions, races, bad input, other tenants |
| "It works on my machine" | Docker, CI, health checks, logs, and knows what happens on deploy |
| Waits for a spec | Asks "what happens when…?" before coding: scale, failure, security |
| Writes code | Reviews code, explains decisions, writes docs others can follow |

**Interview practice:** after each phase, explain the architecture in 5 minutes without notes. Then answer "what breaks at 100× the users?"
