import type { AppDeps } from '../app.js';
import type { DayAttempt } from '../generated/prisma/client.js';
import type { FailReason } from '../generated/prisma/enums.js';
import { dayRules, type Day } from './dayRules.js';

export interface AttemptSummary {
  status: 'passed' | 'failed';
  failReason: FailReason | null;
  score: number;
  breach: number;
  correct: number;
  decided: number;
  total: number;
  missed: number;
}

// How a finished day went: the attempt's totals plus how many of its emails were decided and decided right.
export async function attemptSummary(db: AppDeps['db'], attempt: DayAttempt): Promise<AttemptSummary> {
  const [decided, correct] = await Promise.all([
    db.verdict.count({ where: { attemptId: attempt.id } }),
    db.verdict.count({ where: { attemptId: attempt.id, correct: true } }),
  ]);
  const total = dayRules[attempt.day as Day].emailCount;

  return {
    status: attempt.status === 'failed' ? 'failed' : 'passed',
    failReason: attempt.failReason,
    score: attempt.score,
    breach: attempt.breach,
    correct,
    decided,
    total,
    missed: total - decided,
  };
}
