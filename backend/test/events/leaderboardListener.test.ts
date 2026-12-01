// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDomainEvents, type DomainEventBus } from '../../src/events/domainEvents.js';
import { registerLeaderboardListener } from '../../src/events/listeners/leaderboardListener.js';
import type { SseHub } from '../../src/sse/sseHub.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { finishAttempt, seedBank, startDay } from '../helpers/game.js';
import { openStream, type TestStream } from '../helpers/sse.js';
import { createUser, loginAs } from '../helpers/users.js';

describe('leaderboard listener', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  describe('on its own bus', () => {
    let events: DomainEventBus;
    let publish: ReturnType<typeof vi.fn>;
    let userId: number;

    beforeEach(async () => {
      events = createDomainEvents();
      publish = vi.fn();
      const hub = { add: vi.fn(), send: vi.fn(), publish, size: () => 0 } as unknown as SseHub;
      registerLeaderboardListener(events, ctx.db, hub);
      userId = (await createUser(ctx)).id;
    });

    const passedDay = async (score: number) => {
      const attempt = await ctx.db.dayAttempt.create({ data: { userId, day: 1, status: 'passed', score } });
      await events.emit('day.completed', { userId, attemptId: attempt.id, day: 1, passed: true, score });
    };

    it('publishes the new top 10 after a passed day', async () => {
      await passedDay(450);

      expect(publish).toHaveBeenCalledTimes(1);
      const [event, data] = publish.mock.calls[0] as [string, (viewerId: number) => unknown];
      expect(event).toBe('leaderboard.updated');
      expect(data(userId)).toEqual({ entries: [{ rank: 1, displayName: 'Ann Lee', score: 450, you: true }] });
      expect(data(userId + 1)).toEqual({ entries: [{ rank: 1, displayName: 'Ann Lee', score: 450, you: false }] });
    });

    it('does not publish when the top 10 has not changed', async () => {
      await passedDay(450);
      await passedDay(100);

      expect(publish).toHaveBeenCalledTimes(1);
    });

    it('ignores a failed day', async () => {
      await ctx.db.dayAttempt.create({ data: { userId, day: 1, status: 'passed', score: 450 } });

      await events.emit('day.completed', { userId, attemptId: 'x', day: 2, passed: false, score: 0 });

      expect(publish).not.toHaveBeenCalled();
    });
  });

  describe('through the app', () => {
    let stream: TestStream | undefined;
    afterEach(() => {
      stream?.close();
      stream = undefined;
    });

    it('pushes leaderboard.updated to an open stream when a day is finished through the API', async () => {
      await seedBank(ctx);
      const { cookie } = await loginAs(ctx);
      stream = await openStream(ctx, cookie);
      expect(await stream.next()).toEqual({ event: 'leaderboard.updated', data: { entries: [] } });

      const started = await startDay(ctx, cookie, 1);
      const attemptId = started.body.attemptId as string;
      await ctx.db.dayAttempt.update({ where: { id: attemptId }, data: { score: 450 } });
      ctx.clock.advance(180_000);
      const finished = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });
      expect(finished.body.status).toBe('passed');

      expect(await stream.next()).toEqual({
        event: 'leaderboard.updated',
        data: { entries: [{ rank: 1, displayName: 'Ann Lee', score: 450, you: true }] },
      });
    });
  });
});
