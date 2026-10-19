import express from 'express';
import type { DbClient } from './db/client.js';

export interface AppDeps {
  db: DbClient;
}

export function createApp({ db }: AppDeps) {
  const app = express();

  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    try {
      await db.$queryRaw`SELECT 1`;
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({
        error: { code: 'DATABASE_UNAVAILABLE', message: 'The database is not reachable.' },
      });
    }
  });

  return app;
}
