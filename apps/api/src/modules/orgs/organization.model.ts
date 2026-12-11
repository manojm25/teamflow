import { Schema, model } from 'mongoose';

/** An organization is a TENANT: a customer company whose data is walled off from everyone else's. */
const organizationSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    plan: { type: String, enum: ['free', 'pro'], default: 'free' },
  },
  { timestamps: true },
);

export const Organization = model('Organization', organizationSchema);

export const toPublicOrg = (o: { _id: unknown; name: string; slug: string; plan: string }) => ({
  id: String(o._id),
  name: o.name,
  slug: o.slug,
  plan: o.plan,
});
