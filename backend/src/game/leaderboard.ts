import type { DbClient } from '../db/client.js';

export const LEADERBOARD_SIZE = 10;

// Server-side row: carries the user id so a caller can mark the viewer. Never sent as is.
export interface RankedPlayer {
  rank: number;
  userId: number;
  displayName: string;
  score: number;
}

// What a browser sees: no user id, no email.
export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  score: number;
  you: boolean;
}

// Leaderboard score = the sum of each player's best score on every passed day.
// Ties go to the lower user id (the player who registered first); ranks are positions, never shared.
export async function rankPlayers(db: DbClient): Promise<RankedPlayer[]> {
  const bestPerDay = await db.dayAttempt.groupBy({
    by: ['userId', 'day'],
    where: { status: 'passed' },
    _max: { score: true },
  });

  const totals = new Map<number, number>();
  for (const row of bestPerDay) {
    totals.set(row.userId, (totals.get(row.userId) ?? 0) + (row._max.score ?? 0));
  }

  const users = await db.user.findMany({
    where: { id: { in: [...totals.keys()] } },
    select: { id: true, displayName: true },
  });
  const names = new Map(users.map((u) => [u.id, u.displayName]));

  return [...totals]
    .sort(([idA, scoreA], [idB, scoreB]) => scoreB - scoreA || idA - idB)
    .map(([userId, score], index) => ({ rank: index + 1, userId, displayName: names.get(userId) ?? '', score }));
}

export async function topTen(db: DbClient): Promise<RankedPlayer[]> {
  return (await rankPlayers(db)).slice(0, LEADERBOARD_SIZE);
}

export function toEntries(rows: RankedPlayer[], viewerId: number): LeaderboardEntry[] {
  return rows.map(({ rank, userId, displayName, score }) => ({ rank, displayName, score, you: userId === viewerId }));
}

// The top 10 with the viewer marked, plus the viewer's own row when they rank below 10.
export async function leaderboardFor(
  db: DbClient,
  viewerId: number,
): Promise<{ entries: LeaderboardEntry[]; you: LeaderboardEntry | null }> {
  const ranked = await rankPlayers(db);
  const mine = ranked.find((row) => row.userId === viewerId);
  return {
    entries: toEntries(ranked.slice(0, LEADERBOARD_SIZE), viewerId),
    you: mine && mine.rank > LEADERBOARD_SIZE ? toEntries([mine], viewerId)[0]! : null,
  };
}
