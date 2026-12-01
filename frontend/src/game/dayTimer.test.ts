// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { arrivalsDue, secondsLeft, type DayRule } from './dayTimer';

const day1: DayRule = { emailCount: 6, arrivalSeconds: 20, clockSeconds: 180 };

describe('secondsLeft', () => {
  it('counts down from the full clock', () => {
    expect(secondsLeft(day1, 0)).toBe(180);
    expect(secondsLeft(day1, 30_000)).toBe(150);
  });

  it('never goes negative', () => {
    expect(secondsLeft(day1, 200_000)).toBe(0);
  });
});

describe('arrivalsDue', () => {
  it('delivers the first email immediately', () => {
    expect(arrivalsDue(day1, 0)).toBe(1);
    expect(arrivalsDue(day1, 19_999)).toBe(1);
  });

  it('adds one email per interval', () => {
    expect(arrivalsDue(day1, 20_000)).toBe(2);
    expect(arrivalsDue(day1, 100_000)).toBe(6);
  });

  it('stops at the email count', () => {
    expect(arrivalsDue(day1, 150_000)).toBe(6);
    expect(arrivalsDue(day1, 1_000_000)).toBe(6);
  });
});
