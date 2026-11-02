import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { finishAttempt, seedBank, startDay } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('POST /api/game/attempts/:id/finish', () => {
  let ctx: TestContext;
  let cookie: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  const advance = (ms: number) => {
    ctx.clock.current = new Date(ctx.clock.current.getTime() + ms);
  };

  // Starts day 1 through the API and returns its attempt id.
  async function startedDay() {
    const res = await startDay(ctx, cookie, 1);
    expect(res.status).toBe(201);
    return res.body.attemptId as string;
  }

  // Adds a verdict row for the first `count` emails of the attempt; `correctCount` of them are correct.
  async function decide(attemptId: string, count: number, correctCount = count) {
    const slots = await ctx.db.attemptScenario.findMany({ where: { attemptId }, orderBy: { position: 'asc' } });
    await ctx.db.verdict.createMany({
      data: slots.slice(0, count).map(({ scenarioId }, i) => ({
        attemptId,
        scenarioId,
        verdict: 'safe' as const,
        correct: i < correctCount,
        seconds: 5,
        scoreDelta: i < correctCount ? 100 : 0,
        breachDelta: 0,
      })),
    });
  }

  it('needs a signed-in player', async () => {
    const res = await finishAttempt(ctx, '', 'whatever', { reason: 'clock' });

    expect(res.status).toBe(401);
  });

  it('answers 404 ATTEMPT_NOT_FOUND for an unknown id', async () => {
    const res = await finishAttempt(ctx, cookie, 'no-such-attempt', { reason: 'clock' });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ATTEMPT_NOT_FOUND');
  });

  it("answers 403 NOT_YOUR_ATTEMPT for another player's attempt", async () => {
    const attemptId = await startedDay();
    const { cookie: bob } = await loginAs(ctx, 'bob@example.com');
    advance(180_000);

    const res = await finishAttempt(ctx, bob, attemptId, { reason: 'clock' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_YOUR_ATTEMPT');
    expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).status).toBe('playing');
  });

  it.each([
    ['a missing reason', {}],
    ['an unknown reason', { reason: 'give_up' }],
    ['the breach reason, which only the server can set', { reason: 'breach' }],
  ])('answers 400 VALIDATION for %s', async (_name, body) => {
    const attemptId = await startedDay();
    advance(180_000);

    const res = await finishAttempt(ctx, cookie, attemptId, body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('passes a day when the clock has run out', async () => {
    const attemptId = await startedDay();
    advance(180_000);

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'passed',
      failReason: null,
      score: 0,
      breach: 0,
      correct: 0,
      decided: 0,
      total: 6,
      missed: 6,
    });
    const row = await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } });
    expect(row.status).toBe('passed');
    expect(row.endedAt).not.toBeNull();
  });

  it('rejects the clock 3 s early with 409 TOO_EARLY', async () => {
    const attemptId = await startedDay();
    advance(177_000);

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TOO_EARLY');
    expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).status).toBe('playing');
  });

  it('accepts the clock at exactly 178 s (the 2 s tolerance)', async () => {
    const attemptId = await startedDay();
    advance(178_000);

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('passed');
  });

  it('passes when all six are decided', async () => {
    const attemptId = await startedDay();
    await decide(attemptId, 6, 4);
    await ctx.db.dayAttempt.update({ where: { id: attemptId }, data: { score: 400, breach: 30 } });

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'all_decided' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'passed',
      failReason: null,
      score: 400,
      breach: 30,
      correct: 4,
      decided: 6,
      total: 6,
      missed: 0,
    });
    expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).status).toBe('passed');
  });

  it('rejects 5 of 6 decided with 409 NOT_ALL_DECIDED', async () => {
    const attemptId = await startedDay();
    await decide(attemptId, 5);

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'all_decided' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_ALL_DECIDED');
    expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).status).toBe('playing');
  });

  it('is idempotent', async () => {
    const attemptId = await startedDay();
    advance(180_000);

    const first = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });
    const endedAt = (await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).endedAt;
    advance(60_000);
    const second = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attemptId } })).endedAt).toEqual(endedAt);
  });

  it('returns a breach failure unchanged', async () => {
    const attemptId = await startedDay();
    await ctx.db.dayAttempt.update({
      where: { id: attemptId },
      data: { status: 'failed', failReason: 'breach', breach: 100, score: 50, endedAt: ctx.clock.current },
    });

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'failed',
      failReason: 'breach',
      score: 50,
      breach: 100,
      correct: 0,
      decided: 0,
      total: 6,
      missed: 6,
    });
  });

  it('returns a passed attempt for all_decided without checking the verdicts', async () => {
    const attemptId = await startedDay();
    await ctx.db.dayAttempt.update({
      where: { id: attemptId },
      data: { status: 'passed', endedAt: ctx.clock.current },
    });

    const res = await finishAttempt(ctx, cookie, attemptId, { reason: 'all_decided' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'passed', decided: 0, total: 6, missed: 6 });
  });

  it('lets two simultaneous finishes both succeed', async () => {
    const attemptId = await startedDay();
    advance(180_000);

    const [a, b] = await Promise.all([
      finishAttempt(ctx, cookie, attemptId, { reason: 'clock' }),
      finishAttempt(ctx, cookie, attemptId, { reason: 'clock' }),
    ]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.body).toEqual(b.body);
    expect(a.body.status).toBe('passed');
  });
});
