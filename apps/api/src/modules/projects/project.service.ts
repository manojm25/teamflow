import { isValidObjectId } from 'mongoose';
import type { TenantContext } from '../../lib/context.js';
import { BadRequest, Conflict, NotFound } from '../../lib/errors.js';
import { Project, toPublicProject } from './project.model.js';

/**
 * THE RULE OF THIS FILE: every query includes { orgId: ctx.orgId }.
 * findById(id) alone would let org A read org B's project if it guessed the id.
 * That bug is called an IDOR (Insecure Direct Object Reference) and it is
 * the most common security hole in multi-tenant apps.
 */
const scoped = (ctx: TenantContext, extra: Record<string, unknown> = {}) => ({
  orgId: ctx.orgId,
  ...extra,
});

export async function createProject(
  ctx: TenantContext,
  input: { name: string; key: string; description?: string },
) {
  if (await Project.exists(scoped(ctx, { key: input.key }))) {
    throw Conflict(`Project key ${input.key} is already used`);
  }
  const project = await Project.create({ ...input, orgId: ctx.orgId, createdBy: ctx.userId });
  return toPublicProject(project);
}

/**
 * Cursor pagination: "give me 20 items after this id" instead of "skip 1000, take 20".
 * Skip gets slower the deeper you page and shows duplicates when new rows arrive;
 * a cursor uses the index directly and stays stable.
 */
export async function listProjects(
  ctx: TenantContext,
  opts: { limit: number; cursor?: string; includeArchived: boolean },
) {
  if (opts.cursor && !isValidObjectId(opts.cursor)) throw BadRequest('Invalid cursor');
  const filter = scoped(ctx, {
    ...(opts.includeArchived ? {} : { archivedAt: null }),
    ...(opts.cursor ? { _id: { $lt: opts.cursor } } : {}),
  });
  // Fetch one extra to know whether another page exists.
  const rows = await Project.find(filter).sort({ _id: -1 }).limit(opts.limit + 1).lean();
  const hasMore = rows.length > opts.limit;
  const page = rows.slice(0, opts.limit);
  return {
    projects: page.map(toPublicProject),
    nextCursor: hasMore ? String(page[page.length - 1]!._id) : null,
  };
}

export async function getProject(ctx: TenantContext, id: string) {
  const project = await Project.findOne(scoped(ctx, { _id: id })).lean();
  if (!project) throw NotFound('Project');
  return toPublicProject(project);
}

export async function updateProject(
  ctx: TenantContext,
  id: string,
  input: { name?: string; description?: string; archived?: boolean },
) {
  const { archived, ...rest } = input;
  const update = {
    ...rest,
    ...(archived === undefined ? {} : { archivedAt: archived ? new Date() : null }),
  };
  const project = await Project.findOneAndUpdate(scoped(ctx, { _id: id }), update, { returnDocument: 'after' }).lean();
  if (!project) throw NotFound('Project');
  return toPublicProject(project);
}

export async function deleteProject(ctx: TenantContext, id: string) {
  const { deletedCount } = await Project.deleteOne(scoped(ctx, { _id: id }));
  if (!deletedCount) throw NotFound('Project');
}
