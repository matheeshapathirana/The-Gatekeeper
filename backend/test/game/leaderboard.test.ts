// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { rankPlayers, toEntries, topTen } from '../../src/game/leaderboard.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, loginAs } from '../helpers/users.js';

type Status = 'passed' | 'failed' | 'playing';

describe('leaderboard', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  const player = (name: string) =>
    createUser(ctx, { email: `${name.toLowerCase().replace(/\W/g, '')}@example.com`, displayName: name });

  const play = (userId: number, day: number, status: Status, score: number) =>
    ctx.db.dayAttempt.create({ data: { userId, day, status, score } });

  describe('rankPlayers / topTen', () => {
    it('sums the best passed score per day for each player', async () => {
      const a = await player('Asha');
      const b = await player('Bea');
      await play(a.id, 1, 'passed', 300);
      await play(a.id, 1, 'passed', 450);
      await play(a.id, 2, 'passed', 200);
      await play(b.id, 1, 'passed', 600);

      expect(await rankPlayers(ctx.db)).toEqual([
        { rank: 1, userId: a.id, displayName: 'Asha', score: 650 },
        { rank: 2, userId: b.id, displayName: 'Bea', score: 600 },
      ]);
    });

    it('ignores failed and playing attempts', async () => {
      const a = await player('Asha');
      const c = await player('Cal');
      await play(a.id, 1, 'failed', 900);
      await play(a.id, 2, 'playing', 900);
      await play(a.id, 1, 'passed', 100);
      await play(c.id, 1, 'failed', 900);

      expect(await rankPlayers(ctx.db)).toEqual([{ rank: 1, userId: a.id, displayName: 'Asha', score: 100 }]);
    });

    it('lists a player whose only passed day scored 0', async () => {
      const a = await player('Asha');
      await play(a.id, 1, 'passed', 0);

      expect(await rankPlayers(ctx.db)).toEqual([{ rank: 1, userId: a.id, displayName: 'Asha', score: 0 }]);
    });

    it('breaks ties by the lower user id', async () => {
      const a = await player('Asha');
      const b = await player('Bea');
      await play(b.id, 1, 'passed', 500);
      await play(a.id, 1, 'passed', 500);

      const ranked = await rankPlayers(ctx.db);
      expect(ranked.map((r) => [r.rank, r.userId])).toEqual([
        [1, a.id],
        [2, b.id],
      ]);
    });

    it('topTen keeps the first 10 of 12 players', async () => {
      for (let i = 0; i < 12; i++) {
        const p = await player(`Player ${i}`);
        await play(p.id, 1, 'passed', 100 + i);
      }

      const top = await topTen(ctx.db);
      expect(top).toHaveLength(10);
      expect(top[0]).toMatchObject({ rank: 1, score: 111 });
      expect(top[9]).toMatchObject({ rank: 10, score: 102 });
    });
  });

  describe('toEntries', () => {
    it('marks you by user id even when two players share a display name', () => {
      const rows = [
        { rank: 1, userId: 1, displayName: 'Sam', score: 20 },
        { rank: 2, userId: 2, displayName: 'Sam', score: 10 },
      ];

      expect(toEntries(rows, 2)).toEqual([
        { rank: 1, displayName: 'Sam', score: 20, you: false },
        { rank: 2, displayName: 'Sam', score: 10, you: true },
      ]);
    });
  });

  describe('GET /api/game/leaderboard', () => {
    const get = (cookie?: string) => {
      const req = request(ctx.app).get('/api/game/leaderboard');
      return cookie ? req.set('Cookie', cookie) : req;
    };

    it('needs a session', async () => {
      const res = await get();

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('marks your row in the top 10 and returns you: null', async () => {
      const { cookie, user } = await loginAs(ctx);
      const other = await player('Bea');
      await play(other.id, 1, 'passed', 900);
      await play(user.id, 1, 'passed', 400);

      const res = await get(cookie);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        entries: [
          { rank: 1, displayName: 'Bea', score: 900, you: false },
          { rank: 2, displayName: 'Ann Lee', score: 400, you: true },
        ],
        you: null,
      });
    });

    it('returns your own row when you rank below 10', async () => {
      const { cookie, user } = await loginAs(ctx);
      for (let i = 0; i < 11; i++) {
        const p = await player(`Player ${i}`);
        await play(p.id, 1, 'passed', 1000 + i);
      }
      await play(user.id, 1, 'passed', 50);

      const res = await get(cookie);

      expect(res.body.entries).toHaveLength(10);
      expect(res.body.entries.every((e: { you: boolean }) => !e.you)).toBe(true);
      expect(res.body.you).toEqual({ rank: 12, displayName: 'Ann Lee', score: 50, you: true });
    });

    it('returns you: null and an empty list when no one has passed a day', async () => {
      const { cookie } = await loginAs(ctx);

      const res = await get(cookie);

      expect(res.body).toEqual({ entries: [], you: null });
    });
  });
});
