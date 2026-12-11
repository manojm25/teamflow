import { Schema, model, Types } from 'mongoose';

/**
 * Refresh tokens are stored HASHED. If the database leaks, attackers get
 * hashes they can't use, the same idea as password hashing.
 *
 * `family` groups every token descended from one login. If an already-used
 * token is presented again, someone copied it, so we revoke the whole family.
 */
const refreshTokenSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    family: { type: String, required: true, index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// TTL index: MongoDB deletes expired tokens by itself.
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = model('RefreshToken', refreshTokenSchema);
