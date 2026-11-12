import type { DbClient } from '../db/client.js';
import type { RansomwareIncident } from '../generated/prisma/client.js';

export const INCIDENT_SECONDS = 60;
export const MAX_TRIES = 3;
// Solving the puzzle still costs something: Breach goes up and the day clock loses time.
export const SOLVED_BREACH = 10;
export const SOLVED_CLOCK_BONUS_SECONDS = 30;

// The tables an incident's state changes touch; a transaction client has them too.
type IncidentTables = Pick<DbClient, 'ransomwareIncident' | 'dayAttempt'>;

// One incident per (attempt, email). The unique index decides which of two racing triggers creates it,
// and both then read the same row.
export async function triggerIncident(
  db: Pick<DbClient, 'ransomwareIncident'>,
  attemptId: string,
  scenarioId: string,
  now: Date,
): Promise<RansomwareIncident> {
  await db.ransomwareIncident.createMany({
    data: { attemptId, scenarioId, deadlineAt: new Date(now.getTime() + INCIDENT_SECONDS * 1000) },
    skipDuplicates: true,
  });
  // ransomware.triggered
  return db.ransomwareIncident.findUniqueOrThrow({ where: { attemptId_scenarioId: { attemptId, scenarioId } } });
}

// For callers already inside a transaction. Only the request that closes the incident fails the day,
// and only a day still being played fails.
export async function failIncidentWith(
  tx: IncidentTables,
  incident: { id: string; attemptId: string },
  now: Date,
): Promise<void> {
  const { count } = await tx.ransomwareIncident.updateMany({
    where: { id: incident.id, status: 'open' },
    data: { status: 'failed' },
  });
  if (count === 0) return;
  await tx.dayAttempt.updateMany({
    where: { id: incident.attemptId, status: 'playing' },
    data: { status: 'failed', failReason: 'ransomware', endedAt: now },
  });
  // ransomware.resolved
}

// The incident and its day fail together or not at all.
export async function failIncident(db: DbClient, incident: { id: string; attemptId: string }, now: Date): Promise<void> {
  await db.$transaction((tx) => failIncidentWith(tx, incident, now));
}

// The server keeps no timer: a deadline that passed while nobody asked is enforced on the next request.
export async function expireIfDue(db: DbClient, incident: RansomwareIncident, now: Date): Promise<RansomwareIncident> {
  if (incident.status !== 'open' || incident.deadlineAt > now) return incident;
  await failIncident(db, incident, now);
  return db.ransomwareIncident.findUniqueOrThrow({ where: { id: incident.id } });
}
