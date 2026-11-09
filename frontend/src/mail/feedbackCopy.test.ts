import { describe, expect, it } from 'vitest';
import { feedbackCopy, feedbackTag } from './feedbackCopy';
import { makeResult } from './testFixtures';

describe('feedbackCopy', () => {
  it('a correct report is NICE CATCH!', () => {
    expect(feedbackCopy('report', true)).toEqual({
      heading: 'NICE CATCH!',
      sentence: 'That email was phishing, and you reported it.',
      tone: 'good',
    });
  });

  it('a correct safe is ALL CLEAR!', () => {
    expect(feedbackCopy('safe', true)).toEqual({
      heading: 'ALL CLEAR!',
      sentence: 'That email was genuine, and you let it through.',
      tone: 'good',
    });
  });

  it('a wrong report is FALSE ALARM', () => {
    expect(feedbackCopy('report', false)).toEqual({
      heading: 'FALSE ALARM',
      sentence: 'That email was genuine, so reporting it cost you points.',
      tone: 'bad',
    });
  });

  it('a wrong safe is YOU GOT PHISHED', () => {
    expect(feedbackCopy('safe', false)).toEqual({
      heading: 'YOU GOT PHISHED',
      sentence: 'That email was phishing, and you trusted it.',
      tone: 'bad',
    });
  });

  it('a correct sign-in counts as a correct safe', () => {
    expect(feedbackCopy('signed_in', true)).toEqual(feedbackCopy('safe', true));
  });

  it('a wrong sign-in is YOU GOT PHISHED on a fake page', () => {
    expect(feedbackCopy('signed_in', false)).toEqual({
      heading: 'YOU GOT PHISHED',
      sentence: 'That page was fake, and you signed in.',
      tone: 'bad',
    });
  });
});

describe('feedbackTag', () => {
  it('a correct verdict shows the points won', () => {
    expect(feedbackTag('report', makeResult({ correct: true, scoreDelta: 100 }))).toBe('CORRECT · +100 POINTS');
  });

  it('a false alarm shows the points lost', () => {
    expect(feedbackTag('report', makeResult({ correct: false, scoreDelta: -25 }))).toBe('NOT QUITE · −25 POINTS');
  });

  it('trusting phishing shows the breach added', () => {
    expect(feedbackTag('safe', makeResult({ correct: false, breachDelta: 25 }))).toBe('NOT QUITE · +25% BREACH');
  });
});
