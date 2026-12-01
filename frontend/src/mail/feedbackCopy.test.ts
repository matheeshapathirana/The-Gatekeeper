// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { feedbackCopy, feedbackPills } from './feedbackCopy';
import { makeResult } from './testFixtures';

describe('feedbackCopy', () => {
  it('a correct report is NICE CATCH!', () => {
    expect(feedbackCopy('report', true)).toEqual({
      heading: 'NICE CATCH!',
      sentence: 'That email was phishing, and you reported it.',
      tone: 'good',
      phishing: true,
    });
  });

  it('a correct safe is ALL CLEAR!', () => {
    expect(feedbackCopy('safe', true)).toEqual({
      heading: 'ALL CLEAR!',
      sentence: 'That email was genuine, and you let it through.',
      tone: 'good',
      phishing: false,
    });
  });

  it('a wrong report is FALSE ALARM', () => {
    expect(feedbackCopy('report', false)).toEqual({
      heading: 'FALSE ALARM',
      sentence: 'That email was genuine, so reporting it cost you points.',
      tone: 'bad',
      phishing: false,
    });
  });

  it('a wrong safe is YOU GOT PHISHED', () => {
    expect(feedbackCopy('safe', false)).toEqual({
      heading: 'YOU GOT PHISHED',
      sentence: 'That email was phishing, and you trusted it.',
      tone: 'bad',
      phishing: true,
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
      phishing: true,
    });
  });
});

describe('feedbackPills', () => {
  it('a correct verdict shows the points won and the breach', () => {
    expect(feedbackPills(makeResult({ correct: true, scoreDelta: 100 }))).toEqual(['+100 correct', 'Breach +0%']);
  });

  it('a false alarm shows the points lost', () => {
    expect(feedbackPills(makeResult({ correct: false, scoreDelta: -25 }))).toEqual(['−25 points', 'Breach +0%']);
  });

  it('trusting phishing shows the breach added', () => {
    expect(feedbackPills(makeResult({ correct: false, breachDelta: 25 }))).toEqual(['+0 points', 'Breach +25%']);
  });
});
