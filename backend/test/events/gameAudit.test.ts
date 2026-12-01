// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';
import {
  answerOf,
  answerPuzzle,
  attemptWith,
  finishAttempt,
  firstScenario,
  giveVerdict,
  openAttachment,
  requestPuzzle,
  seedBank,
  startDay,
} from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('audit log: game events', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const phish = firstScenario((s) => s.day === 1 && s.kind === 'email' && s.answer.isPhishing && s.answer.breachDamage === 25);
  const malicious = answerOf('d4-vc-invoice');

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  const audit = (event: string) => ctx.db.auditLog.findMany({ where: { event }, orderBy: { id: 'asc' } });

  async function openIncident() {
    const attempt = await attemptWith(ctx, userId, [malicious.id], 4);
    const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    if (opened.status !== 200) throw new Error(`open failed: ${opened.status} ${JSON.stringify(opened.body)}`);
    return { attempt, incidentId: opened.body.incidentId as string };
  }

  describe('verdict.recorded', () => {
    it('a verdict writes one row with the email, its category and whether it was right', async () => {
      const attempt = await attemptWith(ctx, userId, [phish.id]);

      const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 5 });

      expect(res.status).toBe(200);
      const rows = await audit('verdict.recorded');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        userId,
        detail: { attemptId: attempt.id, scenarioId: phish.id, category: phish.category, correct: true },
      });
    });

    it('a verdict that is refused writes nothing more', async () => {
      const attempt = await attemptWith(ctx, userId, [phish.id]);
      await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'report', seconds: 5 });

      const again = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'safe', seconds: 5 });

      expect(again.status).toBe(409);
      expect(await audit('verdict.recorded')).toHaveLength(1);
    });
  });

  describe('ransomware.triggered', () => {
    it('opening a malicious file writes one row, and opening it again writes no second', async () => {
      const { attempt, incidentId } = await openIncident();

      await openAttachment(ctx, cookie, attempt.id, malicious.id);

      const rows = await audit('ransomware.triggered');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { attemptId: attempt.id, incidentId } });
    });

    it('trusting a malicious email writes one row', async () => {
      const attempt = await attemptWith(ctx, userId, [malicious.id], 4);

      const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 5 });

      const rows = await audit('ransomware.triggered');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { attemptId: attempt.id, incidentId: res.body.ransomwareIncidentId } });
    });

    it('opening the file and then trusting the email is still one incident and one row', async () => {
      const { attempt } = await openIncident();

      await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 5 });

      expect(await audit('ransomware.triggered')).toHaveLength(1);
    });
  });

  describe('ransomware.resolved and ransomware.unavailable', () => {
    it('the right answer writes resolved with solved true', async () => {
      const { incidentId } = await openIncident();
      await requestPuzzle(ctx, cookie, incidentId);

      const res = await answerPuzzle(ctx, cookie, incidentId, 7);

      expect(res.body.status).toBe('solved');
      const rows = await audit('ransomware.resolved');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { incidentId, solved: true } });
      expect(await audit('day.completed')).toHaveLength(0);
    });

    it('a wrong answer with tries left writes nothing', async () => {
      const { incidentId } = await openIncident();
      await requestPuzzle(ctx, cookie, incidentId);

      await answerPuzzle(ctx, cookie, incidentId, 1);

      expect(await audit('ransomware.resolved')).toHaveLength(0);
    });

    it('running out of tries writes resolved with solved false and the failed day', async () => {
      const { attempt, incidentId } = await openIncident();
      for (let i = 0; i < 3; i++) {
        await requestPuzzle(ctx, cookie, incidentId);
        await answerPuzzle(ctx, cookie, incidentId, 1);
      }

      const resolved = await audit('ransomware.resolved');
      expect(resolved).toHaveLength(1);
      expect(resolved[0]).toMatchObject({ userId, detail: { incidentId, solved: false } });
      const days = await audit('day.completed');
      expect(days).toHaveLength(1);
      expect(days[0]).toMatchObject({ userId, detail: { attemptId: attempt.id, day: 4, passed: false, score: 0 } });
    });

    it('a deadline that passed writes resolved and the failed day once, however often the client asks', async () => {
      const { incidentId } = await openIncident();
      await requestPuzzle(ctx, cookie, incidentId);
      ctx.clock.advance(61_000);

      await requestPuzzle(ctx, cookie, incidentId);
      await requestPuzzle(ctx, cookie, incidentId);

      const resolved = await audit('ransomware.resolved');
      expect(resolved).toHaveLength(1);
      expect(resolved[0]).toMatchObject({ userId, detail: { incidentId, solved: false } });
      expect(await audit('day.completed')).toHaveLength(1);
    });

    it('solving at the Breach limit writes the failed day as well', async () => {
      const { attempt, incidentId } = await openIncident();
      await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { breach: 95 } });
      await requestPuzzle(ctx, cookie, incidentId);

      const res = await answerPuzzle(ctx, cookie, incidentId, 7);

      expect(res.body.dayFailed).toBe(true);
      expect((await audit('ransomware.resolved'))[0]).toMatchObject({ detail: { incidentId, solved: true } });
      const days = await audit('day.completed');
      expect(days).toHaveLength(1);
      expect(days[0]).toMatchObject({ userId, detail: { attemptId: attempt.id, passed: false } });
    });

    it('a puzzle service that is down writes unavailable, once', async () => {
      const { incidentId } = await openIncident();
      ctx.puzzles.next = null;

      await requestPuzzle(ctx, cookie, incidentId);
      await requestPuzzle(ctx, cookie, incidentId);

      const rows = await audit('ransomware.unavailable');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { incidentId } });
      expect(await audit('ransomware.resolved')).toHaveLength(0);
    });
  });

  describe('day.completed', () => {
    it('a verdict that fills the Breach meter writes the failed day', async () => {
      const attempt = await attemptWith(ctx, userId, [phish.id]);
      await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { breach: 90, score: 300 } });

      const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: phish.id, verdict: 'safe', seconds: 5 });

      expect(res.body.dayFailed).toBe(true);
      const rows = await audit('day.completed');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { attemptId: attempt.id, day: 1, passed: false, score: 300 } });
    });

    it('finishing a day writes the passed day once, even when finish is sent again', async () => {
      const started = await startDay(ctx, cookie, 1);
      const attemptId = started.body.attemptId as string;
      await ctx.db.dayAttempt.update({ where: { id: attemptId }, data: { score: 450 } });
      ctx.clock.advance(180_000);

      const first = await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });
      await finishAttempt(ctx, cookie, attemptId, { reason: 'clock' });

      expect(first.body.status).toBe('passed');
      const rows = await audit('day.completed');
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ userId, detail: { attemptId, day: 1, passed: true, score: 450 } });
    });

    it('a finish that is refused writes nothing', async () => {
      const started = await startDay(ctx, cookie, 1);

      const res = await finishAttempt(ctx, cookie, started.body.attemptId, { reason: 'clock' });

      expect(res.status).toBe(409);
      expect(await audit('day.completed')).toHaveLength(0);
    });

    it('a finish that finds an expired incident writes resolved and the failed day', async () => {
      const { attempt, incidentId } = await openIncident();
      ctx.clock.advance(61_000);

      const res = await finishAttempt(ctx, cookie, attempt.id, { reason: 'clock' });

      expect(res.body).toMatchObject({ status: 'failed', failReason: 'ransomware' });
      expect((await audit('ransomware.resolved'))[0]).toMatchObject({ userId, detail: { incidentId, solved: false } });
      expect(await audit('day.completed')).toHaveLength(1);
    });
  });
});
