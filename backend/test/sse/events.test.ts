// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { openStream, type TestStream } from '../helpers/sse.js';
import { createUser, loginAs } from '../helpers/users.js';

describe('GET /api/events', () => {
  let ctx: TestContext;
  let stream: TestStream | undefined;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterEach(() => {
    stream?.close();
    stream = undefined;
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('needs a session', async () => {
    stream = await openStream(ctx);

    expect(stream.status).toBe(401);
  });

  it('streams text/event-stream and sends the current top 10 first', async () => {
    const { cookie } = await loginAs(ctx);
    const bea = await createUser(ctx, { email: 'bea@example.com', displayName: 'Bea' });
    await ctx.db.dayAttempt.create({ data: { userId: bea.id, day: 1, status: 'passed', score: 300 } });

    stream = await openStream(ctx, cookie);

    expect(stream.status).toBe(200);
    expect(await stream.next()).toEqual({
      event: 'leaderboard.updated',
      data: { entries: [{ rank: 1, displayName: 'Bea', score: 300, you: false }] },
    });
  });

  it('marks your own row in the snapshot', async () => {
    const { cookie, user } = await loginAs(ctx);
    await ctx.db.dayAttempt.create({ data: { userId: user.id, day: 1, status: 'passed', score: 120 } });

    stream = await openStream(ctx, cookie);

    expect(await stream.next()).toMatchObject({ data: { entries: [{ displayName: 'Ann Lee', you: true }] } });
  });

  it('removes the stream from the hub when the browser disconnects', async () => {
    const { cookie } = await loginAs(ctx);
    stream = await openStream(ctx, cookie);
    await stream.next();
    expect(ctx.sse.size()).toBe(1);

    stream.close();

    await vi.waitFor(() => expect(ctx.sse.size()).toBe(0));
  });
});
