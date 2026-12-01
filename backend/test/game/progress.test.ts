// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { weakestTopic } from '../../src/game/progress.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { passDay, seedBank } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('GET /api/game/progress', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const progress = () => request(ctx.app).get('/api/game/progress').set('Cookie', cookie);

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

  it('is 1 when nothing is passed', async () => {
    const res = await progress();
    expect(res.status).toBe(200);
    expect(res.body.unlockedDay).toBe(1);
  });

  it('is the highest passed day plus 1', async () => {
    await passDay(ctx, userId, 1);
    await passDay(ctx, userId, 2);

    const res = await progress();
    expect(res.status).toBe(200);
    expect(res.body.unlockedDay).toBe(3);
  });

  it('caps at 5', async () => {
    await passDay(ctx, userId, 5);

    const res = await progress();
    expect(res.body.unlockedDay).toBe(5);
  });

  it('ignores playing and failed attempts', async () => {
    await ctx.db.dayAttempt.create({ data: { userId, day: 3, status: 'playing' } });
    await ctx.db.dayAttempt.create({ data: { userId, day: 4, status: 'failed', failReason: 'breach' } });

    const res = await progress();
    expect(res.body.unlockedDay).toBe(1);
  });

  it("ignores other players' passes", async () => {
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    await passDay(ctx, other.id, 1);

    const res = await progress();
    expect(res.body.unlockedDay).toBe(1);
  });

  it('lists every day with its rules, pass state and best score', async () => {
    await passDay(ctx, userId, 1);
    await ctx.db.dayAttempt.create({ data: { userId, day: 1, status: 'passed', score: 720 } });
    await ctx.db.dayAttempt.create({ data: { userId, day: 2, status: 'failed', score: 900, failReason: 'breach' } });

    const { days, leaderboardScore } = (await progress()).body;
    expect(days).toHaveLength(5);
    expect(days[0]).toEqual({ day: 1, emailCount: 6, clockSeconds: 180, passed: true, bestScore: 720 });
    expect(days[1]).toEqual({ day: 2, emailCount: 8, clockSeconds: 210, passed: false, bestScore: 0 });
    expect(leaderboardScore).toBe(720);
  });

  it('lists all five topics, zero-filled, and no weakest topic for a new player', async () => {
    const { topics, weakestTopic: weakest } = (await progress()).body;
    expect(topics.map((t: { topic: string }) => t.topic)).toEqual([
      'sender', 'links', 'login_page', 'attachments', 'pressure',
    ]);
    expect(topics.every((t: { correct: number; decided: number }) => t.correct === 0 && t.decided === 0)).toBe(true);
    expect(weakest).toBeNull();
  });

  it("reports the player's own topic stats and weakest topic", async () => {
    await ctx.db.topicStat.create({ data: { userId, category: 'links', decided: 5, correct: 2 } });
    await ctx.db.topicStat.create({ data: { userId, category: 'sender', decided: 5, correct: 5 } });
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    await ctx.db.topicStat.create({ data: { userId: other.id, category: 'pressure', decided: 9, correct: 0 } });

    const body = (await progress()).body;
    expect(body.topics.find((t: { topic: string }) => t.topic === 'links')).toEqual({ topic: 'links', correct: 2, decided: 5 });
    expect(body.weakestTopic).toBe('links');
  });
});

describe('weakestTopic', () => {
  const t = (topic: string, correct: number, decided: number) => ({ topic, correct, decided }) as never;

  it('needs at least 3 decisions', () => {
    expect(weakestTopic([t('links', 0, 2)])).toBeNull();
    expect(weakestTopic([t('links', 0, 3)])).toBe('links');
  });

  it('is none when every topic is at least 80%', () => {
    expect(weakestTopic([t('links', 4, 5), t('sender', 10, 10)])).toBeNull();
  });

  it('picks the lowest accuracy and breaks ties by more decisions', () => {
    expect(weakestTopic([t('sender', 2, 5), t('links', 1, 5)])).toBe('links');
    expect(weakestTopic([t('sender', 1, 4), t('links', 2, 8)])).toBe('links');
  });
});
