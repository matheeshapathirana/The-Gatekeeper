import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDomainEvents } from '../../src/events/domainEvents.js';
import { registerStatsListener } from '../../src/events/listeners/statsListener.js';
import { loadScenarios } from '../../src/scenarios/load.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { attemptWith, giveVerdict, seedBank } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

type BankScenario = ReturnType<typeof loadScenarios>[number];

describe('topic stats: per-category accuracy kept by the stats listener', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const day1 = loadScenarios().filter((s) => s.day === 1 && s.kind === 'email');
  const [senderA, senderB] = day1.filter((s) => s.category === 'sender');
  const pressure = day1.find((s) => s.category === 'pressure')!;

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  const right = (s: BankScenario) => (s.answer.isPhishing ? 'report' : 'safe');
  const wrong = (s: BankScenario) => (s.answer.isPhishing ? 'safe' : 'report');
  const decide = (who: string, attemptId: string, s: BankScenario, verdict: string) =>
    giveVerdict(ctx, who, attemptId, { scenarioId: s.id, verdict, seconds: 5 });

  const stats = (ofUser = userId) =>
    ctx.db.topicStat.findMany({
      where: { userId: ofUser },
      orderBy: { category: 'asc' },
      select: { category: true, decided: true, correct: true },
    });

  it('a right verdict counts as one decision and one correct in the email\'s category', async () => {
    const attempt = await attemptWith(ctx, userId, [senderA.id]);

    const res = await decide(cookie, attempt.id, senderA, right(senderA));

    expect(res.status).toBe(200);
    expect(await stats()).toEqual([{ category: 'sender', decided: 1, correct: 1 }]);
  });

  it('a wrong verdict counts as a decision but not as correct', async () => {
    const attempt = await attemptWith(ctx, userId, [senderA.id]);

    await decide(cookie, attempt.id, senderA, wrong(senderA));

    expect(await stats()).toEqual([{ category: 'sender', decided: 1, correct: 0 }]);
  });

  it('decisions add up within a category and stay apart between categories', async () => {
    const attempt = await attemptWith(ctx, userId, [senderA.id, senderB.id, pressure.id]);

    await decide(cookie, attempt.id, senderA, right(senderA));
    await decide(cookie, attempt.id, senderB, wrong(senderB));
    await decide(cookie, attempt.id, pressure, right(pressure));

    expect(await stats()).toEqual([
      { category: 'pressure', decided: 1, correct: 1 },
      { category: 'sender', decided: 2, correct: 1 },
    ]);
  });

  it('adds up across attempts', async () => {
    const first = await attemptWith(ctx, userId, [senderA.id]);
    const second = await attemptWith(ctx, userId, [senderA.id]);

    await decide(cookie, first.id, senderA, right(senderA));
    await decide(cookie, second.id, senderA, right(senderA));

    expect(await stats()).toEqual([{ category: 'sender', decided: 2, correct: 2 }]);
  });

  // Straight at the listener: the throwaway test database mixes up different statements sent at the same
  // moment, so racing whole requests here would fail for reasons that have nothing to do with the counting.
  it('verdicts recorded at the same moment all count', async () => {
    const events = createDomainEvents();
    registerStatsListener(events, ctx.db);
    const recorded = { userId, attemptId: 'any-attempt', scenarioId: senderA.id, category: 'sender', correct: true };

    await Promise.all(Array.from({ length: 5 }, () => events.emit('verdict.recorded', recorded)));

    expect(await stats()).toEqual([{ category: 'sender', decided: 5, correct: 5 }]);
  });

  it('a verdict that is refused changes nothing', async () => {
    const attempt = await attemptWith(ctx, userId, [senderA.id]);
    await decide(cookie, attempt.id, senderA, right(senderA));

    const again = await decide(cookie, attempt.id, senderA, right(senderA));

    expect(again.status).toBe(409);
    expect(await stats()).toEqual([{ category: 'sender', decided: 1, correct: 1 }]);
  });

  it('each player has their own numbers', async () => {
    const { cookie: bobCookie, user: bob } = await loginAs(ctx, 'bob@example.com');
    const mine = await attemptWith(ctx, userId, [senderA.id]);
    const theirs = await attemptWith(ctx, bob.id, [senderA.id]);

    await decide(cookie, mine.id, senderA, right(senderA));
    await decide(bobCookie, theirs.id, senderA, wrong(senderA));

    expect(await stats()).toEqual([{ category: 'sender', decided: 1, correct: 1 }]);
    expect(await stats(bob.id)).toEqual([{ category: 'sender', decided: 1, correct: 0 }]);
  });
});
