import type { DbClient } from '../../db/client.js';
import { toEntries, topTen } from '../../game/leaderboard.js';
import type { SseHub } from '../../sse/sseHub.js';
import type { DomainEventBus } from '../domainEvents.js';

export function registerLeaderboardListener(events: DomainEventBus, db: DbClient, sse: SseHub): void {
  let last: string | null = null;

  events.on('day.completed', async ({ passed }) => {
    if (!passed) return;

    // Get the top 10 scores from the database.
    const rows = await topTen(db);
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;

    sse.publish('leaderboard.updated', (viewerId: number) => ({ entries: toEntries(rows, viewerId) }));
  });
}
