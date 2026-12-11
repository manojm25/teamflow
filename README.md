# TeamFlow

A multi-tenant project management SaaS: companies sign up, invite their team, and manage projects and tasks in isolated workspaces.

> **Status:** Phase 1 (foundation) is done: auth, organizations, roles and projects. See the [roadmap](docs/ROADMAP.md).

## Tech stack

| Layer | Choice |
|---|---|
| API | Node 22, Express 5, TypeScript |
| Database | MongoDB 7 (Mongoose) |
| Validation | Zod |
| Auth | JWT access tokens + rotating refresh tokens (httpOnly cookie) |
| Logging | Pino (structured JSON, request ids) |
| Tests | Vitest + Supertest against a real MongoDB |
| Delivery | Docker (multi-stage), GitHub Actions CI |

## Highlights

- **Multi-tenancy:** every tenant-owned document carries `orgId`, and every query is filtered by it. Cross-tenant access is covered by [dedicated tests](apps/api/test/tenancy.test.ts).
- **Role-based access control:** owner, admin, member and guest roles map to permissions, and routes check permissions rather than roles ([rbac.ts](apps/api/src/lib/rbac.ts)).
- **Secure sessions:** short-lived access tokens, refresh-token rotation with reuse detection, hashed refresh tokens, rate-limited login, and the same login error for unknown emails and wrong passwords.
- **Production habits:** environment variables checked at startup, one error format, liveness and readiness checks, graceful shutdown, and the container runs as a non-root user.

## Architecture

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and the decision records in [docs/adr](docs/adr).

## Run it locally

You need Node 22 and Docker.

```bash
docker compose up -d mongo redis
cp apps/api/.env.example apps/api/.env
npm install
npm run dev          # API on http://localhost:4000
npm test             # 18 integration tests
```

## API (v1)

| Method | Path | Permission |
|---|---|---|
| POST | `/api/v1/auth/register` · `/login` · `/refresh` · `/logout` | public |
| GET | `/api/v1/auth/me` | signed in |
| POST/GET | `/api/v1/orgs` | signed in |
| GET/PATCH | `/api/v1/orgs/:orgId` | member / `org:update` |
| GET/POST | `/api/v1/orgs/:orgId/members` | `members:read` / `members:manage` |
| PATCH/DELETE | `/api/v1/orgs/:orgId/members/:userId` | `members:manage` |
| GET/POST | `/api/v1/orgs/:orgId/projects` | `project:read` / `project:create` |
| GET/PATCH/DELETE | `/api/v1/orgs/:orgId/projects/:projectId` | `project:read` / `update` / `delete` |

Errors always look like `{ "error": { "code": "NOT_FOUND", "message": "...", "details": {} } }`.
