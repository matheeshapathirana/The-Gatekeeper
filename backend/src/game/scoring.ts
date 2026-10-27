import type { VerdictChoice } from '../generated/prisma/enums.js';

// docs/02-gameplay.md §5. Only the server scores; the client is told the result afterwards.

export const BREACH_LIMIT = 100;
const CORRECT_POINTS = 100;
const FALSE_ALARM_PENALTY = -25;

// max(0, 50 − 2 × seconds), rounded down so a score stays a whole number.
export function speedBonus(seconds: number): number {
  return Math.max(0, Math.floor(50 - 2 * seconds));
}

export interface Judgement {
  correct: boolean;
  scoreDelta: number;
  breachDelta: number;
}

// "Sign in" on a login page counts as Safe; "Report" is the only way to stop an email.
export function judgeVerdict(
  scenario: { isPhishing: boolean; breachDamage: number },
  verdict: VerdictChoice,
  seconds: number,
): Judgement {
  const reported = verdict === 'report';
  if (reported === scenario.isPhishing) {
    return { correct: true, scoreDelta: CORRECT_POINTS + speedBonus(seconds), breachDelta: 0 };
  }
  return reported
    ? { correct: false, scoreDelta: FALSE_ALARM_PENALTY, breachDelta: 0 }
    : { correct: false, scoreDelta: 0, breachDelta: scenario.breachDamage };
}
