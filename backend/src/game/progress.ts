import type { DbClient } from '../db/client.js';
import { categories } from '../scenarios/schema.js';
import { dayRules, type Day } from './dayRules.js';

// docs/02-gameplay.md §8: a topic needs this many decisions, and under this accuracy, to be called weakest.
export const WEAKEST_MIN_DECIDED = 3;
export const WEAKEST_BELOW_ACCURACY = 0.8;

export interface DayProgress {
  day: Day;
  emailCount: number;
  clockSeconds: number;
  passed: boolean;
  bestScore: number;
}

export interface TopicProgress {
  topic: (typeof categories)[number];
  correct: number;
  decided: number;
}

export interface Progress {
  unlockedDay: number;
  days: DayProgress[];
  topics: TopicProgress[];
  weakestTopic: TopicProgress['topic'] | null;
  leaderboardScore: number;
}

// Lowest accuracy wins; a tie goes to the topic with more decisions, then to category order.
export function weakestTopic(topics: TopicProgress[]): TopicProgress['topic'] | null {
  let weakest: TopicProgress | null = null;
  for (const t of topics) {
    if (t.decided < WEAKEST_MIN_DECIDED || t.correct / t.decided >= WEAKEST_BELOW_ACCURACY) continue;
    if (!weakest) {
      weakest = t;
      continue;
    }
    // Cross-multiplied so no rounding decides a tie.
    const diff = t.correct * weakest.decided - weakest.correct * t.decided;
    if (diff < 0 || (diff === 0 && t.decided > weakest.decided)) weakest = t;
  }
  return weakest?.topic ?? null;
}

export async function progressFor(db: DbClient, userId: number): Promise<Progress> {
  const [bestPerDay, stats] = await Promise.all([
    db.dayAttempt.groupBy({
      by: ['day'],
      where: { userId, status: 'passed' },
      _max: { score: true },
    }),
    db.topicStat.findMany({ where: { userId } }),
  ]);

  const best = new Map(bestPerDay.map((row) => [row.day, row._max.score ?? 0]));
  const days = (Object.keys(dayRules).map(Number) as Day[]).map((day) => ({
    day,
    emailCount: dayRules[day].emailCount,
    clockSeconds: dayRules[day].clockSeconds,
    passed: best.has(day),
    bestScore: best.get(day) ?? 0,
  }));

  const byCategory = new Map(stats.map((s) => [s.category, s]));
  const topics = categories.map((topic) => ({
    topic,
    correct: byCategory.get(topic)?.correct ?? 0,
    decided: byCategory.get(topic)?.decided ?? 0,
  }));

  return {
    unlockedDay: Math.min(5, Math.max(0, ...best.keys()) + 1),
    days,
    topics,
    weakestTopic: weakestTopic(topics),
    leaderboardScore: [...best.values()].reduce((sum, score) => sum + score, 0),
  };
}
