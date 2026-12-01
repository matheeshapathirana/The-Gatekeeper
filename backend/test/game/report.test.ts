// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { attemptWith, seedBank } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('GET /api/game/attempts/:id/report', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const report = (id: string, c = cookie) => request(ctx.app).get(`/api/game/attempts/${id}/report`).set('Cookie', c);

  async function pickScenarios() {
    const phish = await ctx.db.scenario.findFirstOrThrow({ where: { day: 1, isPhishing: true } });
    const safe = await ctx.db.scenario.findFirstOrThrow({ where: { day: 1, isPhishing: false } });
    return { phish, safe };
  }

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('needs a signed-in player', async () => {
    const res = await request(ctx.app).get('/api/game/attempts/x/report');
    expect(res.status).toBe(401);
  });

  it('is 404 for an unknown attempt and 403 for another player', async () => {
    expect((await report('00000000-0000-0000-0000-000000000000')).status).toBe(404);
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    const theirs = await ctx.db.dayAttempt.create({ data: { userId: other.id, day: 1, status: 'passed' } });
    expect((await report(theirs.id)).status).toBe(403);
  });

  it('is 409 while the day is still being played', async () => {
    const attempt = await ctx.db.dayAttempt.create({ data: { userId, day: 1 } });
    const res = await report(attempt.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ATTEMPT_NOT_OVER');
  });

  it('reports each decision, the missed flags only after a wrong call, and per-category accuracy', async () => {
    const { phish, safe } = await pickScenarios();
    const attempt = await attemptWith(ctx, userId, [phish.id, safe.id]);
    await ctx.db.verdict.createMany({
      data: [
        { attemptId: attempt.id, scenarioId: phish.id, verdict: 'safe', correct: false, seconds: 5, scoreDelta: -50, breachDelta: 25 },
        { attemptId: attempt.id, scenarioId: safe.id, verdict: 'safe', correct: true, seconds: 5, scoreDelta: 100, breachDelta: 0 },
      ],
    });
    await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { status: 'passed', score: 50 } });

    const res = await report(attempt.id);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ day: 1, status: 'passed', score: 50, decided: 2, correct: 1, total: 6, accuracy: 17 });

    const [wrong, right] = res.body.decisions;
    expect(wrong).toMatchObject({ scenarioId: phish.id, correct: false, verdict: 'safe', isPhishing: true });
    expect(wrong.missedFlags.length).toBeGreaterThan(0);
    expect(wrong.explanation).toBe(phish.explanation);
    expect(right).toMatchObject({ scenarioId: safe.id, correct: true, missedFlags: [] });

    expect(res.body.categories.map((c: { topic: string }) => c.topic)).toEqual([
      'sender', 'links', 'login_page', 'attachments', 'pressure',
    ]);
    const tallies = res.body.categories as { correct: number; decided: number }[];
    expect(tallies.reduce((n, c) => n + c.decided, 0)).toBe(2);
    expect(tallies.reduce((n, c) => n + c.correct, 0)).toBe(1);
  });

  it('names the weakest topic from all of the' + " player's play, or none", async () => {
    const attempt = await ctx.db.dayAttempt.create({ data: { userId, day: 1, status: 'failed', failReason: 'breach' } });
    expect((await report(attempt.id)).body.weakestTopic).toBeNull();

    await ctx.db.topicStat.create({ data: { userId, category: 'links', decided: 6, correct: 2 } });
    const res = await report(attempt.id);
    expect(res.body).toMatchObject({ weakestTopic: 'links', status: 'failed', failReason: 'breach', decisions: [], accuracy: 0 });
  });
});
