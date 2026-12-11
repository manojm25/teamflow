import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env.js';

/**
 * Two kinds of token:
 *  - Access token: short-lived JWT (15 min) sent on every request. The server
 *    checks it without a DB lookup, which is fast but can't be revoked.
 *  - Refresh token: long-lived random string in an httpOnly cookie, stored in the DB.
 *    It CAN be revoked, and it's only used to get a new access token.
 */
export function signAccessToken(userId: string): string {
  return jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    expiresIn: env.ACCESS_TOKEN_TTL as SignOptions['expiresIn'],
  });
}

export function verifyAccessToken(token: string): string {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  if (typeof payload === 'string' || !payload.sub) throw new Error('Invalid token');
  return payload.sub;
}

export const generateOpaqueToken = () => crypto.randomBytes(48).toString('base64url');
export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
