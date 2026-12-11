import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './lib/db.js';
import { logger } from './lib/logger.js';

async function main() {
  await connectDb(env.MONGO_URL);
  const server = createApp().listen(env.PORT, () => logger.info(`API listening on :${env.PORT}`));

  /**
   * Graceful shutdown: when the platform redeploys, it sends SIGTERM.
   * Stop accepting new requests, let in-flight ones finish, then close the DB,
   * so no user gets a half-finished request.
   */
  const shutdown = (signal: string) => {
    logger.info(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
