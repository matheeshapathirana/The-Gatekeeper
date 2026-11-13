import type { DbClient } from '../../db/client.js';
import { toEntries, topTen } from '../../game/leaderboard.js';
import type { SseHub } from '../../sse/sseHub.js';
import type { DomainEventBus } from '../domainEvents.js';

// When a passed day changes the top 10, pushes the new list to every open browser.
export function registerLeaderboardListener(events: DomainEventBus, db: DbClient, sse: SseHub): void {
  // The last list this instance published; null after a cold start, so the first change always goes out.
  let last: string | null = null;

  events.on('day.completed', async ({ passed }) => {
    // Only best passed scores count, so a failed day cannot move the leaderboard.
    if (!passed) return;

    const rows = await topTen(db);
    const key = JSON.stringify(rows);
    if (key === last) return;
    last = key;

    sse.publish('leaderboard.updated', (viewerId: number) => ({ entries: toEntries(rows, viewerId) }));
  });
}
