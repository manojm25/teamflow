import { Router } from 'express';
import { z } from 'zod';
import { assertObjectId } from '../../lib/ids.js';
import { ROLES } from '../../lib/rbac.js';
import { requirePermission } from '../../middleware/authorize.js';
import { resolveTenant } from '../../middleware/tenant.js';
import { validateBody } from '../../middleware/validate.js';
import { projectRouter } from '../projects/project.routes.js';
import * as orgs from './org.service.js';

const nameSchema = z.object({ name: z.string().trim().min(2).max(80) });
const updateSchema = nameSchema.partial();
const addMemberSchema = z.object({ email: z.string().email().toLowerCase(), role: z.enum(ROLES) });
const roleSchema = z.object({ role: z.enum(ROLES) });

export const orgRouter = Router();

// --- Not tenant-scoped yet: they act on "my orgs" ---
orgRouter.post('/', validateBody(nameSchema), async (req, res) => {
  res.status(201).json({ org: await orgs.createOrg(req.userId!, req.body) });
});
orgRouter.get('/', async (req, res) => {
  res.json({ orgs: await orgs.listMyOrgs(req.userId!) });
});

// --- Everything under /:orgId is tenant-scoped ---
const tenant = Router({ mergeParams: true });
orgRouter.use('/:orgId', resolveTenant, tenant);

tenant.get('/', async (req, res) => {
  res.json({ org: await orgs.getOrg(req.tenant!) });
});
tenant.patch('/', requirePermission('org:update'), validateBody(updateSchema), async (req, res) => {
  res.json({ org: await orgs.updateOrg(req.tenant!, req.body) });
});

tenant.get('/members', requirePermission('members:read'), async (req, res) => {
  res.json({ members: await orgs.listMembers(req.tenant!) });
});
tenant.post('/members', requirePermission('members:manage'), validateBody(addMemberSchema), async (req, res) => {
  res.status(201).json({ member: await orgs.addMember(req.tenant!, req.body) });
});
tenant.patch('/members/:userId', requirePermission('members:manage'), validateBody(roleSchema), async (req, res) => {
  const userId = assertObjectId(req.params.userId as string, 'Member');
  res.json({ member: await orgs.changeRole(req.tenant!, userId, req.body.role) });
});
tenant.delete('/members/:userId', requirePermission('members:manage'), async (req, res) => {
  await orgs.removeMember(req.tenant!, assertObjectId(req.params.userId as string, 'Member'));
  res.status(204).end();
});

tenant.use('/projects', projectRouter);
