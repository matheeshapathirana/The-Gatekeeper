// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENT_IDS, evaluateAchievements, type PassedAttempt } from '../../src/game/achievements.js';
import { dayRules } from '../../src/game/dayRules.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, loginAs } from '../helpers/users.js';

let seq = 0;
const T0 = Date.UTC(2026, 10, 16, 9, 0, 0);

function passed(day: keyof typeof dayRules, overrides: Partial<PassedAttempt> = {}): PassedAttempt {
  seq += 1;
  return {
    id: `a${seq}`,
    day,
    breach: 25,
    endedAt: new Date(T0 + seq * 60_000),
    verdictsCorrect: Array.from({ length: dayRules[day].emailCount }, () => true),
    ransomwareSolved: false,
    ...overrides,
  };
}

const byId = (attempts: PassedAttempt[], id: (typeof ACHIEVEMENT_IDS)[number]) =>
  evaluateAchievements(attempts).find((a) => a.id === id)!;

describe('evaluateAchievements', () => {
  it('returns all six locked for no attempts', () => {
    const result = evaluateAchievements([]);
    expect(result.map((a) => a.id)).toEqual([...ACHIEVEMENT_IDS]);
    for (const a of result) {
      expect(a).toMatchObject({ earned: false, days: [], earnedAt: null, firstAttemptId: null });
    }
  });

  it('first_shift earned by the earliest Day 1 pass', () => {
    const early = passed(1);
    const late = passed(1);
    const a = byId([late, early], 'first_shift');
    expect(a).toMatchObject({ earned: true, days: [1], firstAttemptId: early.id });
    expect(a.earnedAt).toBe(early.endedAt.toISOString());
  });

  it('zero_breach lists every day with a 0-breach pass', () => {
    const attempts = [passed(1, { breach: 0 }), passed(2, { breach: 25 }), passed(3, { breach: 0 })];
    expect(byId(attempts, 'zero_breach')).toMatchObject({
      earned: true,
      days: [1, 3],
      firstAttemptId: attempts[0]!.id,
    });
  });

  it('perfect_shift needs every email decided', () => {
    const short = passed(1, { verdictsCorrect: [true, true, true, true, true] });
    expect(byId([short], 'perfect_shift').earned).toBe(false);

    const full = passed(1, { verdictsCorrect: [true, true, true, true, true, true] });
    expect(byId([full], 'perfect_shift')).toMatchObject({ earned: true, days: [1], firstAttemptId: full.id });
  });

  it('perfect_shift fails on any wrong verdict', () => {
    const attempt = passed(1, { verdictsCorrect: [true, true, false, true, true, true] });
    expect(byId([attempt], 'perfect_shift').earned).toBe(false);
  });

  it('ransomware_survivor from a solved incident', () => {
    const attempt = passed(2, { ransomwareSolved: true });
    expect(byId([passed(1), attempt], 'ransomware_survivor')).toMatchObject({
      earned: true,
      days: [2],
      firstAttemptId: attempt.id,
    });
  });

  it('gatekeeper needs days 1–5 and uses the completing attempt', () => {
    const attempts = [passed(1), passed(2), passed(3), passed(4), passed(5)];
    const a = byId(attempts, 'gatekeeper');
    expect(a).toMatchObject({ earned: true, days: [], firstAttemptId: attempts[4]!.id });
    expect(a.earnedAt).toBe(attempts[4]!.endedAt.toISOString());

    expect(byId([attempts[0]!, attempts[1]!, attempts[2]!, attempts[4]!], 'gatekeeper').earned).toBe(false);
  });

  it('untouchable needs zero_breach on all five days', () => {
    const clean = [1, 2, 3, 4].map((d) => passed(d as 1 | 2 | 3 | 4, { breach: 0 }));
    const dirty = passed(5, { breach: 25 });
    expect(byId([...clean, dirty], 'untouchable').earned).toBe(false);

    const day5 = passed(5, { breach: 0 });
    expect(byId([...clean, dirty, day5], 'untouchable')).toMatchObject({
      earned: true,
      days: [],
      firstAttemptId: day5.id,
    });
  });
});

describe('GET /api/game/achievements', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  const get = (cookie?: string) => {
    const req = request(ctx.app).get('/api/game/achievements');
    return cookie ? req.set('Cookie', cookie) : req;
  };

  const pass = (userId: number, day: number, score: number, breach = 25) =>
    ctx.db.dayAttempt.create({
      data: { userId, day, status: 'passed', score, breach, endedAt: new Date(T0 + day * 60_000) },
    });

  it('401 UNAUTHENTICATED without a cookie', async () => {
    const res = await get();
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('new player: all locked, rank null, score 0', async () => {
    const { cookie } = await loginAs(ctx);
    const res = await get(cookie);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ rank: null, leaderboardScore: 0, displayName: 'Ann Lee' });
    expect(res.body.achievements.map((a: { id: string }) => a.id)).toEqual([...ACHIEVEMENT_IDS]);
    expect(res.body.achievements.every((a: { earned: boolean }) => !a.earned)).toBe(true);
  });

  it('rank and score match the leaderboard', async () => {
    const { cookie, user } = await loginAs(ctx);
    const rival = await createUser(ctx, { email: 'rival@example.com', displayName: 'Rival' });
    await pass(rival.id, 1, 900);
    await pass(user.id, 1, 400);

    const res = await get(cookie);
    expect(res.body).toMatchObject({ rank: 2, leaderboardScore: 400 });
  });

  it('zero_breach earned from a stored 0-breach pass, failed attempts ignored', async () => {
    const { cookie, user } = await loginAs(ctx);
    await ctx.db.dayAttempt.create({
      data: { userId: user.id, day: 1, status: 'failed', breach: 0, endedAt: new Date(T0) },
    });

    const before = (await get(cookie)).body.achievements;
    expect(before.find((a: { id: string }) => a.id === 'zero_breach').earned).toBe(false);
    expect(before.find((a: { id: string }) => a.id === 'first_shift').earned).toBe(false);

    const attempt = await pass(user.id, 1, 300, 0);
    const after = (await get(cookie)).body.achievements;
    expect(after.find((a: { id: string }) => a.id === 'zero_breach')).toMatchObject({
      earned: true,
      days: [1],
      firstAttemptId: attempt.id,
      earnedAt: new Date(T0 + 60_000).toISOString(),
    });
  });

  it('response never contains email or userId', async () => {
    const { cookie, user } = await loginAs(ctx);
    await pass(user.id, 1, 300, 0);

    const res = await get(cookie);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain('ann@example.com');
    expect(body).not.toContain('"userId"');
  });
});
