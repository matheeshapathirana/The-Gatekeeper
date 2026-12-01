// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { attemptWith, firstScenario, giveVerdict, nextEmail, seedBank, startDay } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('POST /api/game/attempts/:id/verdicts', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const phish = firstScenario((s) => s.day === 1 && s.kind === 'email' && s.answer.isPhishing && s.answer.breachDamage === 25);
  const genuine = firstScenario((s) => s.day === 1 && !s.answer.isPhishing);
  const fakePage = firstScenario((s) => s.kind === 'login_page' && s.answer.isPhishing);

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('scores a correct report and reveals the red flags and explanation', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id, genuine.id]);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 5 });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      correct: true,
      scoreDelta: 140,
      breachDelta: 0,
      score: 140,
      breach: 0,
      redFlags: phish.answer.redFlags,
      explanation: phish.answer.explanation,
      dayFailed: false,
    });
  });

  it('stores the verdict and keeps a running score across emails', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id, genuine.id]);

    await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 30 });
    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: genuine.id, verdict: 'report', seconds: 1 });

    expect(res.body).toMatchObject({ correct: false, scoreDelta: -25, score: 75, redFlags: [] });
    const rows = await ctx.db.verdict.findMany({ where: { attemptId: attempt.id }, orderBy: { id: 'asc' } });
    expect(rows.map(({ scenarioId, verdict, correct, seconds, scoreDelta, breachDelta }) => ({
      scenarioId, verdict, correct, seconds, scoreDelta, breachDelta,
    }))).toEqual([
      { scenarioId: phish.id, verdict: 'report', correct: true, seconds: 30, scoreDelta: 100, breachDelta: 0 },
      { scenarioId: genuine.id, verdict: 'report', correct: false, seconds: 1, scoreDelta: -25, breachDelta: 0 },
    ]);
    expect(await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).toMatchObject({ score: 75 });
  });

  it('raises the Breach meter for a trusted phish', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'safe', seconds: 3 });

    expect(res.body).toMatchObject({ correct: false, scoreDelta: 0, breachDelta: 25, breach: 25, dayFailed: false });
  });

  it('accepts Sign in on a login page and charges its breach damage', async () => {
    const attempt = await attemptWith(ctx, userId, [fakePage.id], fakePage.day);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: fakePage.id, verdict: 'signed_in', seconds: 4 });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ correct: false, breachDelta: fakePage.answer.breachDamage });
  });

  it('refuses Sign in on an ordinary email', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'signed_in', seconds: 4 });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', details: { fields: ['verdict'] } });
  });

  it('fails the day when the Breach meter reaches 100, capped at 100', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id, genuine.id]);
    await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { breach: 90 } });

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'safe', seconds: 3 });

    expect(res.body).toMatchObject({ breachDelta: 25, breach: 100, dayFailed: true });
    expect(await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).toMatchObject({
      status: 'failed',
      failReason: 'breach',
      breach: 100,
      endedAt: ctx.clock.current,
    });

    const after = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: genuine.id, verdict: 'safe', seconds: 3 });
    expect(after.status).toBe(409);
    expect(after.body.error.code).toBe('ATTEMPT_OVER');
  });

  it('allows one verdict per email and leaves the score alone on a repeat', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);
    await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'safe', seconds: 3 });

    const again = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 3 });

    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_DECIDED');
    expect(await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).toMatchObject({ score: 0, breach: 25 });
  });

  it('answers 409 NOT_SERVED for an email that has not arrived yet', async () => {
    const { attemptId } = (await startDay(ctx, cookie, 1)).body;
    const unserved = await ctx.db.attemptScenario.findFirstOrThrow({ where: { attemptId } });

    const res = await giveVerdict(ctx, cookie, attemptId, { scenarioId: unserved.scenarioId, verdict: 'report', seconds: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_SERVED');
  });

  it('judges an email served through the API', async () => {
    const { attemptId } = (await startDay(ctx, cookie, 1)).body;
    const { scenario } = (await nextEmail(ctx, cookie, attemptId)).body;

    const res = await giveVerdict(ctx, cookie, attemptId, { scenarioId: scenario.id, verdict: 'report', seconds: 2 });

    expect(res.status).toBe(200);
  });

  it('answers 404 NOT_IN_ATTEMPT for an email from another attempt', async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: genuine.id, verdict: 'safe', seconds: 1 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_IN_ATTEMPT');
  });

  it("answers 403 NOT_YOUR_ATTEMPT for another player's attempt", async () => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);
    const { cookie: bob } = await loginAs(ctx, 'bob@example.com');

    const res = await giveVerdict(ctx, bob, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 1 });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_YOUR_ATTEMPT');
    expect(await ctx.db.verdict.count()).toBe(0);
  });

  it.each([
    ['a missing scenario id', { verdict: 'safe', seconds: 1 }],
    ['an unknown verdict', { scenarioId: 'd1-x', verdict: 'maybe', seconds: 1 }],
    ['negative seconds', { scenarioId: 'd1-x', verdict: 'safe', seconds: -1 }],
    ['seconds as text', { scenarioId: 'd1-x', verdict: 'safe', seconds: '3' }],
  ])('rejects %s with 400 VALIDATION', async (_name, body) => {
    const attempt = await attemptWith(ctx, userId, [phish.id]);

    const res = await giveVerdict(ctx, cookie, attempt.id, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });
});
