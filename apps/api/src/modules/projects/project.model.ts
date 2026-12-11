import { Schema, model, Types } from 'mongoose';

/**
 * Every tenant-owned document carries orgId. This is the "shared database,
 * shared collection" multi-tenancy model (see docs/adr/0002-multi-tenancy.md).
 */
const projectSchema = new Schema(
  {
    orgId: { type: Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    key: { type: String, required: true, uppercase: true }, // e.g. "WEB", for task ids like WEB-42
    description: { type: String, default: '' },
    createdBy: { type: Types.ObjectId, ref: 'User', required: true },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Indexes always START with orgId: every query is filtered by tenant first.
projectSchema.index({ orgId: 1, key: 1 }, { unique: true });
projectSchema.index({ orgId: 1, _id: -1 });

export const Project = model('Project', projectSchema);

export const toPublicProject = (p: {
  _id: unknown; orgId: unknown; name: string; key: string; description?: string | null;
  createdBy: unknown; archivedAt?: Date | null; createdAt?: Date; updatedAt?: Date;
}) => ({
  id: String(p._id),
  orgId: String(p.orgId),
  name: p.name,
  key: p.key,
  description: p.description ?? '',
  createdBy: String(p.createdBy),
  archived: Boolean(p.archivedAt),
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
});
