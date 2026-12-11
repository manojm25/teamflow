import crypto from 'node:crypto';
import type { TenantContext } from '../../lib/context.js';
import { BadRequest, Conflict, Forbidden, NotFound } from '../../lib/errors.js';
import { outranksOrEquals, type Role } from '../../lib/rbac.js';
import { User } from '../auth/user.model.js';
import { Membership } from './membership.model.js';
import { Organization, toPublicOrg } from './organization.model.js';

const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40) || 'org';

export async function createOrg(userId: string, input: { name: string }) {
  const slug = `${slugify(input.name)}-${crypto.randomBytes(3).toString('hex')}`;
  const org = await Organization.create({ name: input.name, slug });
  try {
    await Membership.create({ orgId: org._id, userId, role: 'owner' });
  } catch (err) {
    // Two writes that must succeed together. Without a transaction, we undo the
    // first if the second fails (a "compensating action"). See docs/ROADMAP.md, phase 2.
    await Organization.deleteOne({ _id: org._id });
    throw err;
  }
  return { ...toPublicOrg(org), role: 'owner' as Role };
}

export async function listMyOrgs(userId: string) {
  const memberships = await Membership.find({ userId }).lean();
  const orgs = await Organization.find({ _id: { $in: memberships.map((m) => m.orgId) } }).lean();
  const roleByOrg = new Map(memberships.map((m) => [String(m.orgId), m.role]));
  return orgs.map((o) => ({ ...toPublicOrg(o), role: roleByOrg.get(String(o._id))! }));
}

export async function getOrg(ctx: TenantContext) {
  const org = await Organization.findById(ctx.orgId).lean();
  if (!org) throw NotFound('Organization');
  return { ...toPublicOrg(org), role: ctx.role };
}

export async function updateOrg(ctx: TenantContext, input: { name?: string }) {
  const org = await Organization.findByIdAndUpdate(ctx.orgId, input, { returnDocument: 'after' }).lean();
  if (!org) throw NotFound('Organization');
  return { ...toPublicOrg(org), role: ctx.role };
}

export async function listMembers(ctx: TenantContext) {
  const memberships = await Membership.find({ orgId: ctx.orgId }).lean();
  const users = await User.find({ _id: { $in: memberships.map((m) => m.userId) } }).lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  return memberships.map((m) => {
    const u = byId.get(String(m.userId));
    return { userId: String(m.userId), name: u?.name, email: u?.email, role: m.role };
  });
}

/** You can never hand out a role higher than your own. */
function assertCanGrant(ctx: TenantContext, role: Role) {
  if (!outranksOrEquals(ctx.role, role)) throw Forbidden(`You cannot grant the ${role} role`);
}

export async function addMember(ctx: TenantContext, input: { email: string; role: Role }) {
  assertCanGrant(ctx, input.role);
  const user = await User.findOne({ email: input.email }).lean();
  // Phase 2: send an email invitation instead of requiring an existing account.
  if (!user) throw NotFound('User');
  if (await Membership.exists({ orgId: ctx.orgId, userId: user._id })) {
    throw Conflict('User is already a member');
  }
  await Membership.create({ orgId: ctx.orgId, userId: user._id, role: input.role });
  return { userId: String(user._id), name: user.name, email: user.email, role: input.role };
}

async function loadTargetMembership(ctx: TenantContext, targetUserId: string) {
  const target = await Membership.findOne({ orgId: ctx.orgId, userId: targetUserId });
  if (!target) throw NotFound('Member');
  // Admins can't touch owners; you can only manage people at or below your rank.
  if (!outranksOrEquals(ctx.role, target.role)) throw Forbidden();
  return target;
}

async function assertNotLastOwner(ctx: TenantContext, target: { role: Role }) {
  if (target.role !== 'owner') return;
  const owners = await Membership.countDocuments({ orgId: ctx.orgId, role: 'owner' });
  if (owners <= 1) throw BadRequest('An organization must keep at least one owner');
}

export async function changeRole(ctx: TenantContext, targetUserId: string, role: Role) {
  assertCanGrant(ctx, role);
  const target = await loadTargetMembership(ctx, targetUserId);
  if (role !== 'owner') await assertNotLastOwner(ctx, target);
  target.role = role;
  await target.save();
  return { userId: targetUserId, role };
}

export async function removeMember(ctx: TenantContext, targetUserId: string) {
  const target = await loadTargetMembership(ctx, targetUserId);
  await assertNotLastOwner(ctx, target);
  await target.deleteOne();
}
