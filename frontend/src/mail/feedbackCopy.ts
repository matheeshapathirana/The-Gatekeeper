import type { Verdict, VerdictResult } from '@/events/types';

/** `phishing` is whether the email (or page) was a phishing one, worked out from the verdict and whether it was right. */
export type FeedbackCopy = { heading: string; sentence: string; tone: 'good' | 'bad'; phishing: boolean };

// What the player did and whether it was right already tells the whole story; the server only
// adds the explanation.
export function feedbackCopy(verdict: Verdict, correct: boolean): FeedbackCopy {
  const reported = verdict === 'report';
  if (reported && correct) {
    return { heading: 'NICE CATCH!', sentence: 'That email was phishing, and you reported it.', tone: 'good', phishing: true };
  }
  if (!reported && correct) {
    return { heading: 'ALL CLEAR!', sentence: 'That email was genuine, and you let it through.', tone: 'good', phishing: false };
  }
  if (reported) {
    return { heading: 'FALSE ALARM', sentence: 'That email was genuine, so reporting it cost you points.', tone: 'bad', phishing: false };
  }
  if (verdict === 'signed_in') {
    return { heading: 'YOU GOT PHISHED', sentence: 'That page was fake, and you signed in.', tone: 'bad', phishing: true };
  }
  return { heading: 'YOU GOT PHISHED', sentence: 'That email was phishing, and you trusted it.', tone: 'bad', phishing: true };
}

/** The pills in the card's header: the points won or lost, and the breach added. */
export function feedbackPills(result: VerdictResult): string[] {
  const points = result.correct
    ? `+${result.scoreDelta} correct`
    : `${result.scoreDelta < 0 ? '−' : '+'}${Math.abs(result.scoreDelta)} points`;
  const breach = `Breach ${result.breachDelta < 0 ? '−' : '+'}${Math.abs(result.breachDelta)}%`;
  return [points, breach];
}
