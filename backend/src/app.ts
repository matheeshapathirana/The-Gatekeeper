import cookieParser from 'cookie-parser';
import express from 'express';
import type { Config } from './config.js';
import type { DbClient } from './db/client.js';
import { createAuthRouter } from './auth/routes.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createGameRouter } from './game/routes.js';
import type { PuzzleProvider } from './integrations/bananaClient.js';
import type { EmailSender } from './integrations/emailSender.js';

export interface AppDeps {
  db: DbClient;
  config: Config;
  email: EmailSender;
  puzzles: PuzzleProvider;
  // Routes read the time through this so tests can move the clock.
  now?: () => Date;
}

export function createApp(deps: AppDeps) {
  const { db } = deps;
  const app = express();

  app.use(express.json());
  app.use(cookieParser());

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

  app.use('/api/auth', createAuthRouter(deps));
  app.use('/api/game', createGameRouter(deps));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
