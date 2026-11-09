import type { AppDeps } from '../app.js';
import { categories } from '../scenarios/schema.js';
import { dayRules, type Day } from './dayRules.js';

// docs/02-gameplay.md §8–9: what the office dashboard shows about one player, and the leaderboard.

const LAST_DAY = 5;
// A topic needs this many decisions before it can be called the weakest...
const WEAKEST_MIN_DECISIONS = 3;
// ...and an accuracy below this; at or above it nothing is really slipping.
const WEAKEST_BELOW = 0.8;
const LEADERBOARD_SIZE = 10;

export type Topic = (typeof categories)[number];

export interface DayProgress {
  day: number;
  emailCount: number;
  clockSeconds: number;
  passed: boolean;
  /** Best score of a passed attempt; null until the day is passed. */
  bestScore: number | null;
}

export interface TopicAccuracy {
  topic: Topic;
  correct: number;
  decided: number;
}

export interface Progress {
  unlockedDay: number;
  days: DayProgress[];
  topics: TopicAccuracy[];
  weakestTopic: Topic | null;
  leaderboardScore: number;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  score: number;
  you: boolean;
}

export interface Leaderboard {
  entries: LeaderboardEntry[];
  /** The player's own row when it falls outside `entries`; null when it is inside or they have no score yet. */
  you: LeaderboardEntry | null;
}

/** Best passed score per day, keyed by day. */
async function bestScores(db: AppDeps['db'], userId: number): Promise<Map<number, number>> {
  const rows = await db.dayAttempt.groupBy({
    by: ['day'],
    where: { userId, status: 'passed' },
    _max: { score: true },
  });
  return new Map(rows.map((row) => [row.day, row._max.score ?? 0]));
}

/** Correct and total decisions per topic, across all of the player's attempts. */
async function topicAccuracy(db: AppDeps['db'], userId: number): Promise<TopicAccuracy[]> {
  const verdicts = await db.verdict.findMany({
    where: { attempt: { userId } },
    select: { correct: true, scenario: { select: { category: true } } },
  });
  const tally = new Map<string, TopicAccuracy>(categories.map((topic) => [topic, { topic, correct: 0, decided: 0 }]));
  for (const { correct, scenario } of verdicts) {
    const entry = tally.get(scenario.category);
    if (!entry) continue;
    entry.decided += 1;
    if (correct) entry.correct += 1;
  }
  return [...tally.values()];
}

/**
 * The topic with the lowest accuracy among those with enough decisions, when that accuracy is below 80%;
 * the first listed wins a tie. Null when no topic qualifies.
 */
export function weakestTopic(topics: TopicAccuracy[]): Topic | null {
  let weakest: TopicAccuracy | null = null;
  for (const entry of topics) {
    if (entry.decided < WEAKEST_MIN_DECISIONS) continue;
    if (!weakest || entry.correct / entry.decided < weakest.correct / weakest.decided) weakest = entry;
  }
  return weakest && weakest.correct / weakest.decided < WEAKEST_BELOW ? weakest.topic : null;
}

export async function playerProgress(db: AppDeps['db'], userId: number): Promise<Progress> {
  const [best, topics] = await Promise.all([bestScores(db, userId), topicAccuracy(db, userId)]);

  const highestPassed = Math.max(0, ...best.keys());
  const days = Array.from({ length: LAST_DAY }, (_, index): DayProgress => {
    const day = index + 1;
    const { emailCount, clockSeconds } = dayRules[day as Day];
    const score = best.get(day);
    return { day, emailCount, clockSeconds, passed: score !== undefined, bestScore: score ?? null };
  });

  return {
    unlockedDay: Math.min(LAST_DAY, highestPassed + 1),
    days,
    topics,
    weakestTopic: weakestTopic(topics),
    leaderboardScore: [...best.values()].reduce((sum, score) => sum + score, 0),
  };
}

// docs/03-architecture.md §7: the best passed score per user and day, summed per user.
// Ties keep the player who registered first ahead.
export async function leaderboard(db: AppDeps['db'], userId: number): Promise<Leaderboard> {
  const rows = await db.dayAttempt.groupBy({
    by: ['userId', 'day'],
    where: { status: 'passed' },
    _max: { score: true },
  });

  const totals = new Map<number, number>();
  for (const row of rows) totals.set(row.userId, (totals.get(row.userId) ?? 0) + (row._max.score ?? 0));

  const ranked = [...totals.entries()].sort(([idA, a], [idB, b]) => b - a || idA - idB);
  const yourIndex = ranked.findIndex(([id]) => id === userId);
  const shown = ranked.slice(0, LEADERBOARD_SIZE);
  const needed = yourIndex >= LEADERBOARD_SIZE ? [...shown, ranked[yourIndex]] : shown;

  const users = await db.user.findMany({
    where: { id: { in: needed.map(([id]) => id) } },
    select: { id: true, displayName: true },
  });
  const names = new Map(users.map((user) => [user.id, user.displayName]));

  const entry = ([id, score]: [number, number], index: number): LeaderboardEntry => ({
    rank: index + 1,
    displayName: names.get(id) ?? 'Unknown officer',
    score,
    you: id === userId,
  });

  return {
    entries: shown.map(entry),
    you: yourIndex >= LEADERBOARD_SIZE ? entry(ranked[yourIndex], yourIndex) : null,
  };
}
