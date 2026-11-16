import { Router } from 'express';
import type { RouteDeps } from '../app.js';
import { authedUser, createRequireAuth } from '../auth/requireAuth.js';
import { toEntries, topTen } from '../game/leaderboard.js';

// GET /api/events: one long-lived text/event-stream per signed-in browser tab.
export function createEventsRouter(deps: RouteDeps): Router {
  const { db, sse } = deps;
  const router = Router();
  router.use(createRequireAuth(deps));

  router.get('/', async (req, res) => {
    const user = authedUser(req);
    const client = sse.add(user.id, req, res);

    // Start every stream with the current top 10, so a reconnect (or a stream on another
    // server instance) catches up straight away. The response is never ended here.
    try {
      sse.send(client, 'leaderboard.updated', { entries: toEntries(await topTen(db), user.id) });
    } catch (error) {
      console.error('sse.snapshot_failed', error instanceof Error ? error.message : 'unknown error');
    }
  });

  return router;
}
