import type { RouteDeps } from '../app.js';
import type { DbClient } from '../db/client.js';
import type { RansomwareIncident } from '../generated/prisma/client.js';
import { announceIncidentFailed, type IncidentFailure } from './announce.js';

export const INCIDENT_SECONDS = 60;
export const MAX_TRIES = 3;
// Solving the puzzle still costs something: Breach goes up and the day clock loses time.
export const SOLVED_BREACH = 10;
export const SOLVED_CLOCK_BONUS_SECONDS = 30;

// The tables an incident's state changes touch; a transaction client has them too.
type IncidentTables = Pick<DbClient, 'ransomwareIncident' | 'dayAttempt'>;

// One incident per (attempt, email). The unique index decides which of two racing triggers creates it,
// and both then read the same row. `created` tells the one that did, so it alone announces the incident.
export async function triggerIncident(
  db: Pick<DbClient, 'ransomwareIncident'>,
  attemptId: string,
  scenarioId: string,
  now: Date,
): Promise<{ incident: RansomwareIncident; created: boolean }> {
  const { count } = await db.ransomwareIncident.createMany({
    data: { attemptId, scenarioId, deadlineAt: new Date(now.getTime() + INCIDENT_SECONDS * 1000) },
    skipDuplicates: true,
  });
  const incident = await db.ransomwareIncident.findUniqueOrThrow({ where: { attemptId_scenarioId: { attemptId, scenarioId } } });
  return { incident, created: count === 1 };
}

// For callers already inside a transaction. Only the request that closes the incident fails the day,
// and only a day still being played fails. The caller announces the result once its transaction commits.
export async function failIncidentWith(
  tx: IncidentTables,
  incident: { id: string; attemptId: string },
  now: Date,
): Promise<IncidentFailure> {
  const { count } = await tx.ransomwareIncident.updateMany({
    where: { id: incident.id, status: 'open' },
    data: { status: 'failed' },
  });
  if (count === 0) return { closed: false, endedDay: null };
  const [endedDay] = await tx.dayAttempt.updateManyAndReturn({
    where: { id: incident.attemptId, status: 'playing' },
    data: { status: 'failed', failReason: 'ransomware', endedAt: now },
  });
  return { closed: true, endedDay: endedDay ?? null };
}

// The server keeps no timer: a deadline that passed while nobody asked is enforced on the next request.
// The incident and its day fail together or not at all, and the failure is announced once.
export async function expireIfDue(
  { db, events }: Pick<RouteDeps, 'db' | 'events'>,
  userId: number,
  incident: RansomwareIncident,
  now: Date,
): Promise<RansomwareIncident> {
  if (incident.status !== 'open' || incident.deadlineAt > now) return incident;
  const failure = await db.$transaction((tx) => failIncidentWith(tx, incident, now));
  await announceIncidentFailed(events, userId, incident.id, failure);
  return db.ransomwareIncident.findUniqueOrThrow({ where: { id: incident.id } });
}
