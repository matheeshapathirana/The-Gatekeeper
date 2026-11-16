import cookieParser from 'cookie-parser';
import express from 'express';
import type { Config } from './config.js';
import type { DbClient } from './db/client.js';
import { createAuthRouter } from './auth/routes.js';
import { errorHandler, notFoundHandler } from './errors.js';
import { createDomainEvents, type DomainEventBus } from './events/domainEvents.js';
import { registerAuditLogListener } from './events/listeners/auditLogListener.js';
import { registerLeaderboardListener } from './events/listeners/leaderboardListener.js';
import { registerStatsListener } from './events/listeners/statsListener.js';
import { createGameRouter } from './game/routes.js';
import type { PuzzleProvider } from './integrations/bananaClient.js';
import type { EmailSender } from './integrations/emailSender.js';
import { createEventsRouter } from './sse/routes.js';
import { createSseHub, type SseHub } from './sse/sseHub.js';

export interface AppDeps {
  db: DbClient;
  config: Config;
  email: EmailSender;
  puzzles: PuzzleProvider;
  now?: () => Date;
  sse?: SseHub;
}

export interface RouteDeps extends AppDeps {
  events: DomainEventBus;
  sse: SseHub;
}

export function createApp(deps: AppDeps) {
  const { db } = deps;
  const app = express();

  const events = createDomainEvents();
  const sse = deps.sse ?? createSseHub();
  registerAuditLogListener(events, db);
  registerStatsListener(events, db);
  registerLeaderboardListener(events, db, sse);
  const routeDeps: RouteDeps = { ...deps, events, sse };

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

  app.use('/api/auth', createAuthRouter(routeDeps));
  app.use('/api/game', createGameRouter(routeDeps));
  app.use('/api/events', createEventsRouter(routeDeps));

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
