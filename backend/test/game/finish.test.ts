import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { answerOf, attemptWith, finishAttempt, openAttachment, seedBank, startDay } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('POST /api/game/attempts/:id/finish', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterEach(() => {
    vi.restoreAllMocks();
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

  describe('ransomware incidents', () => {
    const malicious = answerOf('d4-vc-invoice');

    // A day 4 attempt serving ten emails, the malicious one among them, started at the current fake time.
    async function day4Attempt() {
      const others = await ctx.db.scenario.findMany({ where: { day: 4, id: { not: malicious.id } }, take: 9, orderBy: { id: 'asc' } });
      const attempt = await attemptWith(ctx, userId, [malicious.id, ...others.map((s) => s.id)], 4);
      return ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { startedAt: ctx.clock.current } });
    }

    const decideAll = (attemptId: string) =>
      ctx.db.attemptScenario
        .findMany({ where: { attemptId } })
        .then((slots) =>
          ctx.db.verdict.createMany({
            data: slots.map(({ scenarioId }) => ({
              attemptId,
              scenarioId,
              verdict: 'safe' as const,
              correct: true,
              seconds: 5,
              scoreDelta: 100,
              breachDelta: 0,
            })),
          }),
        );

    const incidentWith = (attemptId: string, status: 'open' | 'contained' | 'solved' | 'failed') =>
      ctx.db.ransomwareIncident.create({
        data: {
          attemptId,
          scenarioId: malicious.id,
          status,
          deadlineAt: new Date(ctx.clock.current.getTime() + 60_000),
        },
      });

    it('finish is refused while an incident is open', async () => {
      const attempt = await day4Attempt();
      await decideAll(attempt.id);
      const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);
      expect(opened.status).toBe(200);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INCIDENT_OPEN');
      expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status).toBe('playing');
    });

    it('finish after the deadline fails the day instead', async () => {
      const attempt = await day4Attempt();
      await decideAll(attempt.id);
      await openAttachment(ctx, cookie, attempt.id, malicious.id);
      ctx.clock.advance(60_000);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'failed', failReason: 'ransomware' });
      const row = await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
      expect(row).toMatchObject({ status: 'failed', failReason: 'ransomware' });
      expect(row.endedAt).not.toBeNull();
      expect((await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' })).body).toEqual(res.body);
    });

    it('with two open incidents, one live and one past its deadline, the expired one fails the day and finish returns that summary', async () => {
      const attempt = await day4Attempt();
      await decideAll(attempt.id);
      const other = await ctx.db.attemptScenario.findFirstOrThrow({
        where: { attemptId: attempt.id, scenarioId: { not: malicious.id } },
      });
      // The live one first, so a lookup that reads only one incident finds it.
      await ctx.db.ransomwareIncident.create({
        data: { attemptId: attempt.id, scenarioId: other.scenarioId, deadlineAt: new Date(ctx.clock.current.getTime() + 60_000) },
      });
      await ctx.db.ransomwareIncident.create({
        data: { attemptId: attempt.id, scenarioId: malicious.id, deadlineAt: new Date(ctx.clock.current.getTime() - 1000) },
      });

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ status: 'failed', failReason: 'ransomware' });
      expect(await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).toMatchObject({
        status: 'failed',
        failReason: 'ransomware',
      });
      expect((await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' })).body).toEqual(res.body);
    });

    // A correct answer wins the race against the expiry: finish reads the incident as open and past its
    // deadline, but by the time it would fail it the incident is solved and the day is still being played.
    async function solvedDuringFinish(attemptId: string) {
      const incident = await ctx.db.ransomwareIncident.create({
        data: { attemptId, scenarioId: malicious.id, deadlineAt: new Date(ctx.clock.current.getTime() - 1000) },
      });
      const transaction = ctx.db.$transaction.bind(ctx.db);
      return vi.spyOn(ctx.db, '$transaction').mockImplementationOnce((async (...args: Parameters<typeof transaction>) => {
        await ctx.db.ransomwareIncident.update({ where: { id: incident.id }, data: { status: 'solved' } });
        return transaction(...args);
      }) as never);
    }

    it('an incident solved during finish falls through to the normal checks, which pass a fully decided day', async () => {
      const attempt = await day4Attempt();
      await decideAll(attempt.id);
      const raced = await solvedDuringFinish(attempt.id);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(raced).toHaveBeenCalled();
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('passed');
      expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status).toBe('passed');
    });

    it('an incident solved during finish does not pass a day with undecided emails', async () => {
      const attempt = await day4Attempt();
      const raced = await solvedDuringFinish(attempt.id);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(raced).toHaveBeenCalled();
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('NOT_ALL_DECIDED');
      expect((await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } })).status).toBe('playing');
    });

    it('a solved incident lets the clock finish 30 seconds early', async () => {
      const attempt = await day4Attempt();
      await incidentWith(attempt.id, 'solved');
      ctx.clock.advance((240 - 30) * 1000);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'clock' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('passed');
    });

    it('without a solved incident the same moment is still too early', async () => {
      const attempt = await day4Attempt();
      await incidentWith(attempt.id, 'contained');
      ctx.clock.advance((240 - 30) * 1000);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'clock' });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('TOO_EARLY');
    });

    it.each(['contained', 'failed'] as const)('a %s incident does not block finish', async (status) => {
      const attempt = await day4Attempt();
      await decideAll(attempt.id);
      await incidentWith(attempt.id, status);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'all_decided' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('passed');
    });
  });
});
