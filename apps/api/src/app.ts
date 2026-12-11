import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { env } from './config/env.js';
import './lib/context.js';
import { logger } from './lib/logger.js';
import { authenticate } from './middleware/authenticate.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { orgRouter } from './modules/orgs/org.routes.js';

/**
 * createApp() builds the app WITHOUT starting a server or connecting to a DB.
 * Tests import it directly; server.ts adds the "real world" parts.
 * Express 5 forwards errors thrown in async handlers to errorHandler automatically.
 */
export function createApp() {
  const app = express();

  app.set('trust proxy', 1); // behind Render/Railway's load balancer: use the real client IP
  app.use(
    pinoHttp({
      logger,
      // A request id ties together every log line of one request. It's also returned to the client.
      genReqId: (req, res) => {
        const id = (req.headers['x-request-id'] as string) ?? crypto.randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  // Health checks: "live" = the process runs; "ready" = it can serve traffic (DB connected).
  app.get('/health/live', (_req, res) => res.json({ status: 'ok' }));
  app.get('/health/ready', (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'unavailable', db: dbUp });
  });

  // Versioned API: /api/v2 can change things later without breaking old clients.
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/orgs', authenticate, orgRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
