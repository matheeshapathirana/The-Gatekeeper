// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { dayRules } from '../../src/game/dayRules.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { answerOf, nextEmail, passDay, seedBank, startDay } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('POST /api/game/attempts', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('needs a signed-in player', async () => {
    const res = await request(ctx.app).post('/api/game/attempts').send({ day: 1 });
    expect(res.status).toBe(401);
  });

  it("starts day 1 with that day's rules", async () => {
    const res = await startDay(ctx, cookie, 1);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      attemptId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      day: 1,
      ...dayRules[1],
    });
    const attempt = await ctx.db.dayAttempt.findUniqueOrThrow({ where: { id: res.body.attemptId } });
    expect(attempt).toMatchObject({ userId, day: 1, status: 'playing', score: 0, breach: 0 });
  });

  it('chooses distinct emails from that day only, half of them phishing, none served yet', async () => {
    const res = await startDay(ctx, cookie, 1);

    const chosen = await ctx.db.attemptScenario.findMany({
      where: { attemptId: res.body.attemptId },
      include: { scenario: true },
      orderBy: { position: 'asc' },
    });
    expect(chosen).toHaveLength(6);
    expect(chosen.map((c) => c.position)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(chosen.every((c) => c.scenario.day === 1 && c.servedAt === null)).toBe(true);
    expect(chosen.filter((c) => c.scenario.isPhishing)).toHaveLength(3);
  });

  it.each([[{ day: 0 }], [{ day: 6 }], [{ day: '1' }], [{ day: 1.5 }], [{}]])('rejects %j with 400 VALIDATION', async (body) => {
    const res = await request(ctx.app).post('/api/game/attempts').set('Cookie', cookie).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('keeps day 2 locked until day 1 is passed', async () => {
    const locked = await startDay(ctx, cookie, 2);
    expect(locked.status).toBe(403);
    expect(locked.body.error.code).toBe('DAY_LOCKED');

    await passDay(ctx, userId, 1);
    expect((await startDay(ctx, cookie, 2)).status).toBe(201);
  });

  it("does not unlock a day from someone else's pass", async () => {
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    await passDay(ctx, other.id, 1);

    expect((await startDay(ctx, cookie, 2)).status).toBe(403);
  });

  it('answers 503 DAY_NOT_READY for a day without enough scenarios', async () => {
    await passDay(ctx, userId, 4);
    await ctx.db.scenario.deleteMany({ where: { day: 5 } });

    const res = await startDay(ctx, cookie, 5);
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('DAY_NOT_READY');
  });
});

describe('GET /api/game/attempts/:id/next', () => {
  let ctx: TestContext;
  let cookie: string;
  let attemptId: string;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie } = await loginAs(ctx));
    attemptId = (await startDay(ctx, cookie, 1)).body.attemptId;
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('serves the chosen emails in order, then answers 204', async () => {
    const order = await ctx.db.attemptScenario.findMany({ where: { attemptId }, orderBy: { position: 'asc' } });

    for (const { scenarioId } of order) {
      const res = await nextEmail(ctx, cookie, attemptId);
      expect(res.status).toBe(200);
      expect(res.body.scenario.id).toBe(scenarioId);
    }
    const done = await nextEmail(ctx, cookie, attemptId);
    expect(done.status).toBe(204);
  });

  it('records when each email was served', async () => {
    const res = await nextEmail(ctx, cookie, attemptId);

    const row = await ctx.db.attemptScenario.findUniqueOrThrow({
      where: { attemptId_scenarioId: { attemptId, scenarioId: res.body.scenario.id } },
    });
    expect(row.servedAt).toEqual(ctx.clock.current);
  });

  it('sends only what the player may see, never the answer', async () => {
    const res = await nextEmail(ctx, cookie, attemptId);
    const { scenario } = res.body;

    expect(Object.keys(scenario).sort()).toEqual(['attachment', 'body', 'id', 'kind', 'links', 'sender', 'subject']);
    const raw = JSON.stringify(res.body);
    const source = answerOf(scenario.id);
    expect(raw).not.toContain(source.answer.explanation);
    for (const flag of source.answer.redFlags) expect(raw).not.toContain(flag.text);
  });

  it("fills in the player's name and leaves no placeholder behind", async () => {
    const bodies: string[] = [];
    for (let i = 0; i < 6; i++) {
      const { scenario } = (await nextEmail(ctx, cookie, attemptId)).body;
      bodies.push(scenario.subject, scenario.body);
    }

    const text = bodies.join('\n');
    expect(text).toContain('Ann Lee');
    expect(text).not.toMatch(/\{(displayName|date|time)\}/);
  });

  it("answers 403 NOT_YOUR_ATTEMPT for another player's attempt", async () => {
    const { cookie: bob } = await loginAs(ctx, 'bob@example.com');

    const res = await nextEmail(ctx, bob, attemptId);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_YOUR_ATTEMPT');
  });

  it('answers 404 ATTEMPT_NOT_FOUND for an unknown attempt', async () => {
    const res = await nextEmail(ctx, cookie, '00000000-0000-4000-8000-000000000000');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ATTEMPT_NOT_FOUND');
  });

  it('answers 409 ATTEMPT_OVER once the day has ended', async () => {
    await ctx.db.dayAttempt.update({ where: { id: attemptId }, data: { status: 'failed', failReason: 'breach' } });

    const res = await nextEmail(ctx, cookie, attemptId);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ATTEMPT_OVER');
  });
});
