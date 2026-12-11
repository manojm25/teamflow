import type { RequestHandler } from 'express';
import { Forbidden, Unauthorized } from '../lib/errors.js';
import { can, type Permission } from '../lib/rbac.js';

/** Step 3: are you ALLOWED to do this specific action? (authorization) */
export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!req.tenant) return next(Unauthorized());
    if (!can(req.tenant.role, permission)) return next(Forbidden());
    next();
  };
