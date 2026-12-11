# 3. Short-lived JWT access tokens + rotating refresh tokens

**Status:** accepted

## Context
A JWT can't be revoked before it expires. A long-lived JWT that gets stolen stays valid for its whole lifetime. Server sessions can be revoked, but need a lookup on every request.

## Decision
- **Access token:** a JWT that lives 15 minutes. It's sent in the `Authorization` header and kept in memory by the frontend (not localStorage, where any XSS can read it).
- **Refresh token:** a random string in an `httpOnly`, `Secure` cookie scoped to `/api/v1/auth`. It's stored *hashed* in MongoDB with a TTL index.
- **Rotation:** every refresh issues a new refresh token and revokes the old one.
- **Reuse detection:** if a revoked token shows up again, someone copied it, so every token in that login's `family` is revoked.

## Consequences
- A stolen access token works for 15 minutes at most. A stolen refresh token is detected on first reuse.
- Logout really works on the server side.
- Cross-site cookies need `SameSite=None; Secure` in production because the frontend (GitHub Pages) and API live on different domains. CSRF exposure is limited because the cookie only reaches `/auth` endpoints, and those can't change data without a JWT.
