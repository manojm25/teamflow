import { Schema, model, Types } from 'mongoose';
import { ROLES, type Role } from '../../lib/rbac.js';

/**
 * Users and organizations are many-to-many: one person can belong to several
 * orgs with a different role in each. The role lives on the MEMBERSHIP, not the user.
 */
const membershipSchema = new Schema(
  {
    orgId: { type: Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ROLES, required: true },
  },
  { timestamps: true },
);

// One membership per user per org. This index also makes the tenant check fast.
membershipSchema.index({ orgId: 1, userId: 1 }, { unique: true });
// "Which orgs am I in?" query.
membershipSchema.index({ userId: 1 });

export const Membership = model<{ orgId: Types.ObjectId; userId: Types.ObjectId; role: Role }>(
  'Membership',
  membershipSchema,
);
