import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { attemptWith, firstScenario, passDay, seedBank } from '../helpers/game.js';
import { createUser, loginAs } from '../helpers/users.js';

describe('GET /api/game/progress', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const progress = () => request(ctx.app).get('/api/game/progress').set('Cookie', cookie);

  // Records one decision on a scenario of `category`, right or wrong, in its own attempt.
  async function decide(category: string, correct: boolean, owner = userId) {
    const scenario = firstScenario((s) => s.category === category);
    const attempt = await attemptWith(ctx, owner, [scenario.id], scenario.day);
    await ctx.db.verdict.create({
      data: { attemptId: attempt.id, scenarioId: scenario.id, verdict: 'report', correct, seconds: 5, scoreDelta: 0, breachDelta: 0 },
    });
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
    const res = await request(ctx.app).get('/api/game/progress');
    expect(res.status).toBe(401);
  });

  it('starts at day 1 with nothing passed', async () => {
    const res = await progress();
    expect(res.status).toBe(200);
    expect(res.body.unlockedDay).toBe(1);
    expect(res.body.leaderboardScore).toBe(0);
    expect(res.body.weakestTopic).toBeNull();
    expect(res.body.days).toHaveLength(5);
    expect(res.body.days[0]).toEqual({ day: 1, emailCount: 6, clockSeconds: 180, passed: false, bestScore: null });
  });

  it('unlocks the highest passed day plus 1', async () => {
    await passDay(ctx, userId, 1);
    await passDay(ctx, userId, 2);

    const res = await progress();
    expect(res.body.unlockedDay).toBe(3);
  });

  it('caps at 5', async () => {
    await passDay(ctx, userId, 5);

    const res = await progress();
    expect(res.body.unlockedDay).toBe(5);
  });

  it('ignores playing and failed attempts', async () => {
    await ctx.db.dayAttempt.create({ data: { userId, day: 3, status: 'playing', score: 900 } });
    await ctx.db.dayAttempt.create({ data: { userId, day: 4, status: 'failed', failReason: 'breach', score: 900 } });

    const res = await progress();
    expect(res.body.unlockedDay).toBe(1);
    expect(res.body.days.every((day: { passed: boolean }) => !day.passed)).toBe(true);
    expect(res.body.leaderboardScore).toBe(0);
  });

  it("ignores other players' passes", async () => {
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    await passDay(ctx, other.id, 1);

    const res = await progress();
    expect(res.body.unlockedDay).toBe(1);
  });

  it('keeps the best passed score per day and sums them into the leaderboard score', async () => {
    await passDay(ctx, userId, 1, 400);
    await passDay(ctx, userId, 1, 640);
    await passDay(ctx, userId, 2, 820);

    const res = await progress();
    expect(res.body.days[0]).toMatchObject({ day: 1, passed: true, bestScore: 640 });
    expect(res.body.days[1]).toMatchObject({ day: 2, passed: true, bestScore: 820 });
    expect(res.body.days[2]).toMatchObject({ day: 3, passed: false, bestScore: null });
    expect(res.body.leaderboardScore).toBe(1460);
  });

  it('counts decisions per topic and names the weakest one with at least 3 decisions', async () => {
    for (const correct of [true, true, true]) await decide('sender', correct);
    for (const correct of [true, false, false]) await decide('links', correct);
    // Worse, but only 2 decisions: not enough to be the weakest.
    for (const correct of [false, false]) await decide('pressure', correct);

    const res = await progress();
    const topic = (name: string) => res.body.topics.find((t: { topic: string }) => t.topic === name);
    expect(topic('sender')).toEqual({ topic: 'sender', correct: 3, decided: 3 });
    expect(topic('links')).toEqual({ topic: 'links', correct: 1, decided: 3 });
    expect(topic('pressure')).toEqual({ topic: 'pressure', correct: 0, decided: 2 });
    expect(topic('attachments')).toEqual({ topic: 'attachments', correct: 0, decided: 0 });
    expect(res.body.weakestTopic).toBe('links');
  });

  it('names no weakest topic when every topic with enough decisions is at 80% or better', async () => {
    for (const correct of [true, true, true, true, false]) await decide('sender', correct);
    for (const correct of [false, false]) await decide('links', correct);

    const res = await progress();
    expect(res.body.weakestTopic).toBeNull();
  });

  it("leaves other players' decisions out of the topics", async () => {
    const other = await createUser(ctx, { email: 'bob@example.com', displayName: 'Bob' });
    for (const correct of [false, false, false]) await decide('links', correct, other.id);

    const res = await progress();
    expect(res.body.topics.every((t: { decided: number }) => t.decided === 0)).toBe(true);
    expect(res.body.weakestTopic).toBeNull();
  });
});

describe('GET /api/game/leaderboard', () => {
  let ctx: TestContext;

  const board = (cookie: string) => request(ctx.app).get('/api/game/leaderboard').set('Cookie', cookie);

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('needs a signed-in player', async () => {
    const res = await request(ctx.app).get('/api/game/leaderboard');
    expect(res.status).toBe(401);
  });

  it('is empty before anyone passes a day', async () => {
    const { cookie } = await loginAs(ctx);
    const res = await board(cookie);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ entries: [], you: null });
  });

  it('ranks players by the sum of their best passed score per day', async () => {
    const { cookie, user: ann } = await loginAs(ctx);
    const cy = await createUser(ctx, { email: 'cy@example.com', displayName: 'CyberSam' });
    await passDay(ctx, ann.id, 1, 300);
    await passDay(ctx, ann.id, 1, 600);
    await passDay(ctx, ann.id, 2, 500);
    await passDay(ctx, cy.id, 1, 900);
    await ctx.db.dayAttempt.create({ data: { userId: cy.id, day: 2, status: 'failed', score: 5000 } });

    const res = await board(cookie);
    expect(res.body).toEqual({
      entries: [
        { rank: 1, displayName: 'Ann Lee', score: 1100, you: true },
        { rank: 2, displayName: 'CyberSam', score: 900, you: false },
      ],
      you: null,
    });
  });

  it('shows the top 10 and adds your own row when you rank lower', async () => {
    const { cookie, user: ann } = await loginAs(ctx);
    for (let i = 0; i < 11; i += 1) {
      const other = await createUser(ctx, { email: `p${i}@example.com`, displayName: `Player ${i}` });
      await passDay(ctx, other.id, 1, 1000 - i);
    }
    await passDay(ctx, ann.id, 1, 10);

    const res = await board(cookie);
    expect(res.body.entries).toHaveLength(10);
    expect(res.body.entries[0]).toEqual({ rank: 1, displayName: 'Player 0', score: 1000, you: false });
    expect(res.body.entries.some((entry: { you: boolean }) => entry.you)).toBe(false);
    expect(res.body.you).toEqual({ rank: 12, displayName: 'Ann Lee', score: 10, you: true });
  });

  it('never sends email addresses', async () => {
    const { cookie, user: ann } = await loginAs(ctx);
    await passDay(ctx, ann.id, 1, 100);

    const res = await board(cookie);
    expect(JSON.stringify(res.body)).not.toContain('@');
  });
});
