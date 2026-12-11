import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { BadRequest } from '../lib/errors.js';

/**
 * Validate and replace req.body with the parsed value.
 * After this runs, handlers can trust the body's shape and types,
 * and unknown fields are stripped (so nobody can sneak in `role: "owner"`).
 */
export const validateBody =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      return next(BadRequest('Validation failed', result.error.flatten().fieldErrors));
    }
    req.body = result.data;
    next();
  };
