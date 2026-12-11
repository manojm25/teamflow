import pino from 'pino';
import { env, isProd } from '../config/env.js';

/**
 * Structured (JSON) logging. In production, log platforms can search and filter
 * fields like `orgId` or `requestId`, which plain console.log text can't do.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  redact: ['req.headers.authorization', 'req.headers.cookie', '*.password'],
  ...(isProd || env.LOG_LEVEL === 'silent'
    ? {}
    : { transport: { target: 'pino-pretty', options: { colorize: true } } }),
});
