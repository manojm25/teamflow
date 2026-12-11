# 2. Multi-tenancy: shared database, `orgId` on every document

**Status:** accepted

## Context
Many companies (tenants) use one deployment. Their data must never mix. The three common models:

| Model | Isolation | Cost and ops | Fits |
|---|---|---|---|
| Database per tenant | strongest | high: N databases to migrate and back up | few large enterprise customers, compliance needs |
| Schema/collection per tenant | medium | medium | rarely worth it in MongoDB |
| **Shared collections + `orgId` column** | enforced in code | lowest | many small or medium tenants (most SaaS) |

## Decision
Shared collections. Every tenant-owned document has `orgId`. Protection comes from three layers:

1. `resolveTenant` middleware checks membership before any tenant route runs.
2. Services take a `TenantContext` and add `{ orgId }` to *every* query. `findById` is not used on tenant data.
3. Tests in `tenancy.test.ts` try to cross tenants and must get 404.

Indexes start with `orgId`, so per-tenant queries stay fast as the collection grows.

## Consequences
- Cheap and simple to run: one database, one migration.
- A forgotten `orgId` filter is a data leak, so this rule is the top item in code review.
- "Noisy neighbour": one huge tenant can slow others. Later options: per-tenant rate limits, or moving big tenants to their own database (the code already passes the tenant everywhere, which makes that possible).
