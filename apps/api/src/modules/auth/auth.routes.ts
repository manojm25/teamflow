import { Router, type CookieOptions, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env, isProd, isTest } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { validateBody } from '../../middleware/validate.js';
import * as auth from './auth.service.js';

const REFRESH_COOKIE = 'tf_refresh';
const cookieOptions: CookieOptions = {
  httpOnly: true, // JavaScript in the browser can't read it, so XSS can't steal it
  secure: isProd, // HTTPS only in production
  sameSite: isProd ? 'none' : 'lax', // 'none' because the frontend and API are on different domains
  path: '/api/v1/auth', // the cookie is only sent to auth endpoints
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 86_400_000,
};

const setRefreshCookie = (res: Response, token: string) =>
  res.cookie(REFRESH_COOKIE, token, cookieOptions);

// Slow down password guessing: at most 20 attempts per 15 minutes per IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => isTest,
});

const registerSchema = z.object({
  email: z.string().email().toLowerCase(),
  name: z.string().trim().min(1).max(100),
  password: z.string().min(8).max(128),
});
const loginSchema = z.object({
  email: z.string().email().toLowerCase(),
  password: z.string().min(1).max(128),
});

export const authRouter = Router();

authRouter.post('/register', authLimiter, validateBody(registerSchema), async (req, res) => {
  const { user, accessToken, refreshToken } = await auth.register(req.body);
  setRefreshCookie(res, refreshToken);
  res.status(201).json({ user, accessToken });
});

authRouter.post('/login', authLimiter, validateBody(loginSchema), async (req, res) => {
  const { user, accessToken, refreshToken } = await auth.login(req.body);
  setRefreshCookie(res, refreshToken);
  res.json({ user, accessToken });
});

authRouter.post('/refresh', async (req, res) => {
  const { accessToken, refreshToken } = await auth.refresh(req.cookies?.[REFRESH_COOKIE]);
  setRefreshCookie(res, refreshToken);
  res.json({ accessToken });
});

authRouter.post('/logout', async (req, res) => {
  await auth.logout(req.cookies?.[REFRESH_COOKIE]);
  res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
  res.status(204).end();
});

authRouter.get('/me', authenticate, async (req, res) => {
  res.json({ user: await auth.getMe(req.userId!) });
});
