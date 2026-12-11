import type { RequestHandler } from 'express';
import { NotFound, Unauthorized } from '../lib/errors.js';
import { assertObjectId } from '../lib/ids.js';
import { Membership } from '../modules/orgs/membership.model.js';

/**
 * Step 2: WHICH organization are you working in, and are you allowed in it?
 *
 * Reads :orgId from the URL, checks the user is a member, and attaches
 * req.tenant = { userId, orgId, role }.
 *
 * If the user is NOT a member we answer 404, not 403. A 403 would confirm
 * that the organization exists, which leaks information to outsiders.
 */
export const resolveTenant: RequestHandler = async (req, _res, next) => {
  if (!req.userId) return next(Unauthorized());
  const orgId = assertObjectId(req.params.orgId as string | undefined, 'Organization');

  const membership = await Membership.findOne({ orgId, userId: req.userId }).lean();
  if (!membership) return next(NotFound('Organization'));

  req.tenant = { userId: req.userId, orgId, role: membership.role };
  next();
};
