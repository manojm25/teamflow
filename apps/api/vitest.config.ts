import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./test/setup.ts'],
    // Tests share one database, so run files one after another.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      MONGO_URL: process.env.MONGO_URL ?? 'mongodb://localhost:27017/teamflow_test',
      JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters',
      LOG_LEVEL: 'silent',
    },
  },
});
