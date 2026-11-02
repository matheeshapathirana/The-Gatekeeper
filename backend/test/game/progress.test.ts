import request from 'supertest';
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
    expect(res.body).toEqual({ unlockedDay: 1 });
  });

  it('is the highest passed day plus 1', async () => {
    await passDay(ctx, userId, 1);
    await passDay(ctx, userId, 2);

    const res = await progress();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ unlockedDay: 3 });
  });

  it('caps at 5', async () => {
    await passDay(ctx, userId, 5);

    const res = await progress();
    expect(res.body).toEqual({ unlockedDay: 5 });
  });

  it('ignores playing and failed attempts', async () => {
    await ctx.db.dayAttempt.create({ data: { userId, day: 3, status: 'playing' } });
    await ctx.db.dayAttempt.create({ data: { userId, day: 4, status: 'failed', failReason: 'breach' } });

    const res = await progress();
    expect(res.body).toEqual({ unlockedDay: 1 });
  });

  it("ignores other players' passes", async () => {
    const { user: other } = await loginAs(ctx, 'bob@example.com');
    await passDay(ctx, other.id, 1);

    const res = await progress();
    expect(res.body).toEqual({ unlockedDay: 1 });
  });
});
