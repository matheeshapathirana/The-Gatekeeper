// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { dayRules } from '../../src/game/dayRules.js';
import { BREACH_LIMIT, judgeVerdict, speedBonus } from '../../src/game/scoring.js';

const phish = { isPhishing: true, breachDamage: 25 };
const genuine = { isPhishing: false, breachDamage: 25 };

describe('dayRules', () => {
  it.each([
    [1, 6, 20, 180],
    [2, 8, 18, 210],
    [3, 8, 18, 210],
    [4, 10, 15, 240],
    [5, 12, 12, 240],
  ])('day %i has %i emails every %i s on a %i s clock', (day, emailCount, arrivalSeconds, clockSeconds) => {
    expect(dayRules[day as keyof typeof dayRules]).toEqual({ emailCount, arrivalSeconds, clockSeconds });
  });
});

describe('speedBonus', () => {
  it.each([
    [0, 50],
    [10, 30],
    [12.4, 25],
    [25, 0],
    [90, 0],
  ])('after %f s is %i', (seconds, bonus) => {
    expect(speedBonus(seconds)).toBe(bonus);
  });
});

describe('judgeVerdict', () => {
  it('rewards reporting a phish with 100 plus the speed bonus', () => {
    expect(judgeVerdict(phish, 'report', 5)).toEqual({ correct: true, scoreDelta: 140, breachDelta: 0 });
  });

  it('rewards trusting genuine mail the same way', () => {
    expect(judgeVerdict(genuine, 'safe', 30)).toEqual({ correct: true, scoreDelta: 100, breachDelta: 0 });
  });

  it('takes 25 off for a false alarm on genuine mail', () => {
    expect(judgeVerdict(genuine, 'report', 2)).toEqual({ correct: false, scoreDelta: -25, breachDelta: 0 });
  });

  it("adds the scenario's breach damage for a trusted phish", () => {
    expect(judgeVerdict(phish, 'safe', 2)).toEqual({ correct: false, scoreDelta: 0, breachDelta: 25 });
  });

  it('treats signing in on a fake login page as trusting it', () => {
    const fakePage = { isPhishing: true, breachDamage: 35 };
    expect(judgeVerdict(fakePage, 'signed_in', 2)).toEqual({ correct: false, scoreDelta: 0, breachDelta: 35 });
  });

  it('treats signing in on a genuine login page as a correct trust', () => {
    expect(judgeVerdict(genuine, 'signed_in', 0).correct).toBe(true);
  });

  it('fails the day at a breach of 100', () => {
    expect(BREACH_LIMIT).toBe(100);
  });
});
