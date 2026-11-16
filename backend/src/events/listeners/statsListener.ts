import type { DbClient } from '../../db/client.js';
import type { DomainEventBus } from '../domainEvents.js';

// Keeps each player's accuracy per red-flag category, the numbers behind the weakest topic.
export function registerStatsListener(events: DomainEventBus, db: DbClient): void {
  events.on('verdict.recorded', async ({ userId, category, correct }) => {
    const right = correct ? 1 : 0;
    // One statement, so two verdicts arriving together both count.
    await db.topicStat.upsert({
      where: { userId_category: { userId, category } },
      create: { userId, category, decided: 1, correct: right },
      update: { decided: { increment: 1 }, correct: { increment: right } },
    });
  });
}
