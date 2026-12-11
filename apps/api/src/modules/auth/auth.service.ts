import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../config/env.js';
import { Conflict, Unauthorized } from '../../lib/errors.js';
import { logger } from '../../lib/logger.js';
import { RefreshToken } from './refresh-token.model.js';
import { generateOpaqueToken, hashToken, signAccessToken } from './tokens.js';
import { User, toPublicUser } from './user.model.js';

const BCRYPT_ROUNDS = 12;
// Used to make failed logins for unknown emails take as long as real ones,
// so attackers can't discover which emails are registered by timing responses.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

async function issueTokens(userId: string, family: string = crypto.randomUUID()) {
  const refreshToken = generateOpaqueToken();
  await RefreshToken.create({
    userId,
    family,
    tokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
  });
  return { accessToken: signAccessToken(userId), refreshToken };
}

export async function register(input: { email: string; name: string; password: string }) {
  if (await User.exists({ email: input.email })) throw Conflict('Email is already registered');
  const user = await User.create({
    email: input.email,
    name: input.name,
    passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
  });
  return { user: toPublicUser(user), ...(await issueTokens(String(user._id))) };
}

export async function login(input: { email: string; password: string }) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  // Same message whether the email or the password was wrong.
  if (!user || !ok) throw Unauthorized('Invalid email or password');
  return { user: toPublicUser(user), ...(await issueTokens(String(user._id))) };
}

/** Refresh-token rotation: every refresh token can be used exactly once. */
export async function refresh(refreshToken: string | undefined) {
  if (!refreshToken) throw Unauthorized('No refresh token');
  const stored = await RefreshToken.findOne({ tokenHash: hashToken(refreshToken) });
  if (!stored || stored.expiresAt < new Date()) throw Unauthorized('Invalid refresh token');

  if (stored.revokedAt) {
    // Reuse of an old token means it was stolen. Log out every session in this family.
    await RefreshToken.updateMany({ family: stored.family }, { revokedAt: new Date() });
    logger.warn({ userId: String(stored.userId) }, 'Refresh token reuse detected');
    throw Unauthorized('Invalid refresh token');
  }

  // Atomic "check and revoke" so two parallel requests can't both use one token.
  const claimed = await RefreshToken.findOneAndUpdate(
    { _id: stored._id, revokedAt: null },
    { revokedAt: new Date() },
  );
  if (!claimed) throw Unauthorized('Invalid refresh token');

  return issueTokens(String(stored.userId), stored.family);
}

export async function logout(refreshToken: string | undefined) {
  if (!refreshToken) return;
  await RefreshToken.updateOne({ tokenHash: hashToken(refreshToken) }, { revokedAt: new Date() });
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw Unauthorized();
  return toPublicUser(user);
}
