import { Router } from 'express';
import { z } from 'zod';
import { BadRequest } from '../../lib/errors.js';
import { assertObjectId } from '../../lib/ids.js';
import { requirePermission } from '../../middleware/authorize.js';
import { validateBody } from '../../middleware/validate.js';
import * as projects from './project.service.js';

const createSchema = z.object({
  name: z.string().trim().min(1).max(100),
  key: z.string().trim().regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, '2-10 letters/digits, starting with a letter').toUpperCase(),
  description: z.string().max(2000).optional(),
});
const updateSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(2000),
    archived: z.boolean(),
  })
  .partial();
const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().optional(),
  includeArchived: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
});

// mergeParams lets this router see :orgId from the parent router.
export const projectRouter = Router({ mergeParams: true });

projectRouter.get('/', requirePermission('project:read'), async (req, res) => {
  const q = listQuery.safeParse(req.query);
  if (!q.success) throw BadRequest('Invalid query', q.error.flatten().fieldErrors);
  res.json(await projects.listProjects(req.tenant!, q.data));
});

projectRouter.post('/', requirePermission('project:create'), validateBody(createSchema), async (req, res) => {
  res.status(201).json({ project: await projects.createProject(req.tenant!, req.body) });
});

projectRouter.get('/:projectId', requirePermission('project:read'), async (req, res) => {
  const id = assertObjectId(req.params.projectId as string, 'Project');
  res.json({ project: await projects.getProject(req.tenant!, id) });
});

projectRouter.patch('/:projectId', requirePermission('project:update'), validateBody(updateSchema), async (req, res) => {
  const id = assertObjectId(req.params.projectId as string, 'Project');
  res.json({ project: await projects.updateProject(req.tenant!, id, req.body) });
});

projectRouter.delete('/:projectId', requirePermission('project:delete'), async (req, res) => {
  await projects.deleteProject(req.tenant!, assertObjectId(req.params.projectId as string, 'Project'));
  res.status(204).end();
});
