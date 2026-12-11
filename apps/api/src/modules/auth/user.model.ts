import { Schema, model, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    // select: false = never returned by queries unless explicitly asked for.
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);

export const toPublicUser = (u: { _id: unknown; email: string; name: string }) => ({
  id: String(u._id),
  email: u.email,
  name: u.name,
});
