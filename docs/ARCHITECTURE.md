# Architecture

## The big picture (target, end of phase 5)

```mermaid
flowchart LR
  Web[React app<br/>GitHub Pages] -->|HTTPS + JWT| API[API<br/>Express]
  Web <-->|WebSocket| RT[Socket.io]
  API --> DB[(MongoDB)]
  API --> Cache[(Redis)]
  API -->|enqueue job| Q[[BullMQ queue]]
  Q --> Worker[Worker process]
  Worker --> Mail[Email]
  API --> S3[(File storage)]
  Stripe[Stripe] -->|webhooks| API
  RT --> Cache
```

Today (phase 1) only **Web → API → MongoDB** exists. Each phase adds one box.

## How one request flows

`GET /api/v1/orgs/:orgId/projects/:projectId`

```
request
  → pino-http      give it a request id; log it
  → helmet, cors   security headers; which websites may call us
  → authenticate   WHO are you?          (JWT → req.userId)          401 if not
  → resolveTenant  WHICH org, and are you in it? (→ req.tenant)      404 if not a member
  → requirePermission('project:read')  may you do THIS?             403 if not
  → route handler  parse input, call the service
  → service        business rules; every query filtered by orgId    404 if not found
  → errorHandler   turns any thrown error into the standard JSON shape
```

Each step does one job. That's why a bug in one place can't quietly skip the others.

## Code layout: modular, by feature

```
apps/api/src/
  config/      env.ts: validated configuration
  lib/         shared building blocks (errors, rbac, logger, db)
  middleware/  authenticate → resolveTenant → requirePermission, plus validation and errors
  modules/
    auth/      user model, tokens, service, routes
    orgs/      organization + membership, service, routes
    projects/  model, service, routes
  app.ts       builds the Express app (no server, no DB, so tests can use it)
  server.ts    connects the DB, listens, shuts down gracefully
```

**Why by feature, not by type** (all controllers in one folder, all models in another)? When you work on "projects", everything you touch sits in one folder. Later, a module could be split into its own service with little untangling. This shape is called a *modular monolith*.

**Inside a module**, the layers have strict jobs:

| Layer | Knows about HTTP? | Knows about the DB? | Job |
|---|---|---|---|
| `*.routes.ts` | yes | no | parse and validate input, pick a status code |
| `*.service.ts` | no | yes | business rules, tenant filtering |
| `*.model.ts` | no | yes | schema, indexes |

Services never see `req` or `res`. That means a background job, a WebSocket handler or a CLI script can call the same service later.

## Decisions

Why things are the way they are: [docs/adr](adr/).
