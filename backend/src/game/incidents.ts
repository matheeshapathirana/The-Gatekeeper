import type { DbClient } from '../db/client.js';
import type { RansomwareIncident } from '../generated/prisma/client.js';

export const INCIDENT_SECONDS = 60;
export const MAX_TRIES = 3;
// Solving the puzzle still costs something: Breach goes up and the day clock loses time.
export const SOLVED_BREACH = 10;
export const SOLVED_CLOCK_BONUS_SECONDS = 30;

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
