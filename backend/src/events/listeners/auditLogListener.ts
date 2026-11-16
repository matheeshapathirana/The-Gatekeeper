import type { DbClient } from '../../db/client.js';
import { DOMAIN_EVENT_NAMES, type DomainEventBus } from '../domainEvents.js';

// Keeps a record of every domain event: who it was about, what happened, and the rest of the payload.
export function registerAuditLogListener(events: DomainEventBus, db: DbClient): void {
  for (const name of DOMAIN_EVENT_NAMES) {
    events.on(name, async ({ userId, ...detail }) => {
      await db.auditLog.create({ data: { userId, event: name, detail } });
    });
  }
}
