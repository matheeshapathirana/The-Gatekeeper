import type { DbClient } from '../db/client.js';
import type { DayAttempt } from '../generated/prisma/client.js';
import { categories, type Scenario } from '../scenarios/schema.js';
import { toPublicScenario } from './publicScenario.js';
import { weakestTopic, type TopicProgress } from './progress.js';
import { attemptSummary, type AttemptSummary } from './summary.js';

type Category = (typeof categories)[number];

export interface ReportDecision {
  scenarioId: string;
  sender: string;
  subject: string;
  isPhishing: boolean;
  verdict: 'safe' | 'report' | 'signed_in';
  correct: boolean;
  scoreDelta: number;
  // The red flags the player did not act on: all of the email's flags after a wrong call, none after a right one.
  missedFlags: { category: Category; text: string }[];
  explanation: string;
}

export interface DayReport extends AttemptSummary {
  day: number;
  accuracy: number; // % of the day's emails decided right; undecided emails count against it
  decisions: ReportDecision[];
  categories: TopicProgress[]; // this day only
  weakestTopic: Category | null; // across all of the player's play
}

// docs/02-gameplay.md §8. Only for a day that has ended.
export async function dayReport(db: DbClient, attempt: DayAttempt, player: { displayName: string }): Promise<DayReport> {
  const [summary, verdicts, stats] = await Promise.all([
    attemptSummary(db, attempt),
    db.verdict.findMany({
      where: { attemptId: attempt.id },
      orderBy: { createdAt: 'asc' },
      include: { scenario: true },
    }),
    db.topicStat.findMany({ where: { userId: attempt.userId } }),
  ]);

  const perCategory = new Map<string, TopicProgress>(categories.map((topic) => [topic, { topic, correct: 0, decided: 0 }]));
  const decisions = verdicts.map((v): ReportDecision => {
    const tally = perCategory.get(v.scenario.category);
    if (tally) {
      tally.decided += 1;
      if (v.correct) tally.correct += 1;
    }
    const shown = toPublicScenario(v.scenario, { displayName: player.displayName, now: attempt.startedAt });
    return {
      scenarioId: v.scenarioId,
      sender: shown.sender.name,
      subject: shown.subject,
      isPhishing: v.scenario.isPhishing,
      verdict: v.verdict,
      correct: v.correct,
      scoreDelta: v.scoreDelta,
      missedFlags: v.correct ? [] : (v.scenario.redFlags as Scenario['answer']['redFlags']),
      explanation: v.scenario.explanation,
    };
  });

  const allTime = categories.map((topic) => {
    const row = stats.find((s) => s.category === topic);
    return { topic, correct: row?.correct ?? 0, decided: row?.decided ?? 0 };
  });

  return {
    ...summary,
    day: attempt.day,
    accuracy: summary.total === 0 ? 0 : Math.round((summary.correct / summary.total) * 100),
    decisions,
    categories: [...perCategory.values()],
    weakestTopic: weakestTopic(allTime),
  };
}
