import type { Verdict, VerdictResult } from '@/events/types';

export type FeedbackCopy = { heading: string; sentence: string; tone: 'good' | 'bad' };

// What the player did and whether it was right already tells the whole story; the server only
// adds the red flags and the explanation.
export function feedbackCopy(verdict: Verdict, correct: boolean): FeedbackCopy {
  const reported = verdict === 'report';
  if (reported && correct) {
    return { heading: 'NICE CATCH!', sentence: 'That email was phishing, and you reported it.', tone: 'good' };
  }
  if (!reported && correct) {
    return { heading: 'ALL CLEAR!', sentence: 'That email was genuine, and you let it through.', tone: 'good' };
  }
  if (reported) {
    return { heading: 'FALSE ALARM', sentence: 'That email was genuine, so reporting it cost you points.', tone: 'bad' };
  }
  if (verdict === 'signed_in') {
    return { heading: 'YOU GOT PHISHED', sentence: 'That page was fake, and you signed in.', tone: 'bad' };
  }
  return { heading: 'YOU GOT PHISHED', sentence: 'That email was phishing, and you trusted it.', tone: 'bad' };
}

/** The pill at the top of the card: what the decision won or cost. */
export function feedbackTag(_verdict: Verdict, result: VerdictResult): string {
  if (result.correct) return `CORRECT · +${result.scoreDelta} POINTS`;
  if (result.breachDelta > 0) return `NOT QUITE · +${result.breachDelta}% BREACH`;
  return `NOT QUITE · −${Math.abs(result.scoreDelta)} POINTS`;
}
