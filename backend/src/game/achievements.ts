import type { DbClient } from '../db/client.js';
import { dayRules, type Day } from './dayRules.js';
import { rankPlayers } from './leaderboard.js';

// Stable ids, in the order the player sees them.
export const ACHIEVEMENT_IDS = [
  'first_shift',
  'zero_breach',
  'perfect_shift',
  'ransomware_survivor',
  'gatekeeper',
  'untouchable',
] as const;

export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export interface Achievement {
  id: AchievementId;
  title: string;
  description: string; // how to earn it, shown when locked
  earned: boolean;
  days: number[]; // ascending; empty when not earned or not day-specific
  earnedAt: string | null; // ISO
  firstAttemptId: string | null;
}

// What the rules need to know about one passed attempt.
export interface PassedAttempt {
  id: string;
  day: number;
  breach: number;
  endedAt: Date;
  verdictsCorrect: boolean[];
  ransomwareSolved: boolean;
}

const COPY: Record<AchievementId, { title: string; description: string }> = {
  first_shift: { title: 'First Shift', description: 'Pass Day 1.' },
  zero_breach: { title: 'Zero Breach', description: 'Pass a day with the Breach meter at 0%.' },
  perfect_shift: { title: 'Perfect Shift', description: 'Pass a day with every email decided correctly.' },
  ransomware_survivor: {
    title: 'Ransomware Survivor',
    description: 'Solve a ransomware lock and still pass the day.',
  },
  gatekeeper: { title: 'Gatekeeper', description: 'Pass all five days.' },
  untouchable: { title: 'Untouchable', description: 'Earn Zero Breach on all five days.' },
};

const DAYS = Object.keys(dayRules).map(Number);

const isZeroBreach = (a: PassedAttempt) => a.breach === 0;

// A shift counts as perfect only when every email of the day got a verdict and all were right —
// running out the clock with unread mail does not.
const isPerfect = (a: PassedAttempt) =>
  a.verdictsCorrect.length === dayRules[a.day as Day]?.emailCount && a.verdictsCorrect.every(Boolean);

const byEndedAt = (a: PassedAttempt, b: PassedAttempt) => a.endedAt.getTime() - b.endedAt.getTime();

function earned(id: AchievementId, days: number[], at: PassedAttempt | undefined): Achievement {
  return {
    id,
    ...COPY[id],
    earned: at !== undefined,
    days: at ? days : [],
    earnedAt: at ? at.endedAt.toISOString() : null,
    firstAttemptId: at ? at.id : null,
  };
}

// An achievement earned on specific days: the earliest qualifying attempt marks when it was first earned.
function perDay(id: AchievementId, attempts: PassedAttempt[], qualifies: (a: PassedAttempt) => boolean): Achievement {
  const hits = attempts.filter(qualifies).sort(byEndedAt);
  const days = [...new Set(hits.map((a) => a.day))].sort((a, b) => a - b);
  return earned(id, days, hits[0]);
}

// An achievement that needs every day: the attempt that completed the set is the latest of the
// earliest qualifying attempts per day.
function allDays(id: AchievementId, attempts: PassedAttempt[], qualifies: (a: PassedAttempt) => boolean): Achievement {
  const firsts = DAYS.map((day) => attempts.filter((a) => a.day === day && qualifies(a)).sort(byEndedAt)[0]);
  if (firsts.some((a) => a === undefined)) return earned(id, [], undefined);
  return earned(id, [], (firsts as PassedAttempt[]).sort(byEndedAt).at(-1));
}

export function evaluateAchievements(attempts: PassedAttempt[]): Achievement[] {
  return [
    perDay('first_shift', attempts, (a) => a.day === 1),
    perDay('zero_breach', attempts, isZeroBreach),
    perDay('perfect_shift', attempts, isPerfect),
    perDay('ransomware_survivor', attempts, (a) => a.ransomwareSolved),
    allDays('gatekeeper', attempts, () => true),
    allDays('untouchable', attempts, isZeroBreach),
  ];
}

// What a browser sees: achievements plus the viewer's own rank and score. No user id, no email.
export interface AchievementsResponse {
  achievements: Achievement[];
  rank: number | null; // null until the player has passed a day
  leaderboardScore: number;
  displayName: string;
}

export async function achievementsFor(
  db: DbClient,
  user: { id: number; displayName: string },
): Promise<AchievementsResponse> {
  const rows = await db.dayAttempt.findMany({
    where: { userId: user.id, status: 'passed' },
    select: {
      id: true,
      day: true,
      breach: true,
      startedAt: true,
      endedAt: true,
      verdicts: { select: { correct: true } },
      ransomwareIncidents: { select: { status: true } },
    },
  });

  const attempts: PassedAttempt[] = rows.map((row) => ({
    id: row.id,
    day: row.day,
    breach: row.breach,
    endedAt: row.endedAt ?? row.startedAt,
    verdictsCorrect: row.verdicts.map((v) => v.correct),
    ransomwareSolved: row.ransomwareIncidents.some((i) => i.status === 'solved'),
  }));

  const mine = (await rankPlayers(db)).find((row) => row.userId === user.id);
  return {
    achievements: evaluateAchievements(attempts),
    rank: mine?.rank ?? null,
    leaderboardScore: mine?.score ?? 0,
    displayName: user.displayName,
  };
}
