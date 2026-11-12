import type { DomainEventBus } from '../events/domainEvents.js';
import type { DayAttempt } from '../generated/prisma/client.js';

// What failing an incident changed. `closed` is false when another request closed it first, and
// `endedDay` is the attempt only when this failure is what ended the day.
export interface IncidentFailure {
  closed: boolean;
  endedDay: DayAttempt | null;
}

// Call these after the change is committed, never inside the transaction that makes it.

// A day that has just ended, passed or failed.
export function announceDayCompleted(events: DomainEventBus, attempt: DayAttempt): Promise<void> {
  return events.emit('day.completed', {
    userId: attempt.userId,
    attemptId: attempt.id,
    day: attempt.day,
    passed: attempt.status === 'passed',
    score: attempt.score,
  });
}

// An incident that has just failed, and the day it took with it.
export async function announceIncidentFailed(
  events: DomainEventBus,
  userId: number,
  incidentId: string,
  failure: IncidentFailure,
): Promise<void> {
  if (!failure.closed) return;
  await events.emit('ransomware.resolved', { userId, incidentId, solved: false });
  if (failure.endedDay) await announceDayCompleted(events, failure.endedDay);
}
