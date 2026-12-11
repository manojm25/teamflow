import type { Role } from './rbac.js';

/**
 * Who is making the request, and inside which organization (tenant).
 * Every tenant-scoped service function takes this as its first argument,
 * so it is impossible to call one without saying which tenant you're in.
 */
export interface TenantContext {
  userId: string;
  orgId: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      tenant?: TenantContext;
    }
  }
}
