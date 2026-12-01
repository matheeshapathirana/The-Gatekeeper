// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { BREACH_LIMIT } from '../../src/game/scoring.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { answerOf, attemptWith, giveVerdict, openAttachment, seedBank } from '../helpers/game.js';
import { loginAs } from '../helpers/users.js';

describe('attachments and the ransomware trigger', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const malicious = answerOf('d4-vc-invoice');
  const harmless = answerOf('d4-timetable-pdf');
  const noFile = answerOf('d4-hr-payslip');
  const ids = [malicious.id, harmless.id, noFile.id];

  beforeEach(async () => {
    ctx = await createTestContext();
    await seedBank(ctx);
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('a safe attachment returns its preview and creates no incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await openAttachment(ctx, cookie, attempt.id, harmless.id);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ malicious: false, preview: harmless.public.attachment!.preview });
    expect(await ctx.db.ransomwareIncident.count()).toBe(0);
  });

  it('a malicious attachment creates one open incident due in 60 s', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ malicious: true, incidentId: expect.any(String) });
    const incident = await ctx.db.ransomwareIncident.findUniqueOrThrow({ where: { id: res.body.incidentId } });
    expect(incident).toMatchObject({ attemptId: attempt.id, scenarioId: malicious.id, status: 'open', triesUsed: 0 });
    expect(incident.deadlineAt).toEqual(new Date(ctx.clock.current.getTime() + 60_000));
  });

  it('opening twice returns the same incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const first = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    ctx.clock.advance(5_000);
    const second = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(second.body.incidentId).toBe(first.body.incidentId);
    expect(await ctx.db.ransomwareIncident.count()).toBe(1);
  });

  it('re-opening after the incident is solved returns incidentId null', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    const first = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    await ctx.db.ransomwareIncident.update({ where: { id: first.body.incidentId }, data: { status: 'solved' } });

    const second = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(second.status).toBe(200);
    expect(second.body).toEqual({ malicious: true, incidentId: null });
    expect(await ctx.db.ransomwareIncident.count()).toBe(1);
  });

  it.each(['failed', 'contained'] as const)('re-opening after the incident is %s returns incidentId null', async (status) => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    const first = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    await ctx.db.ransomwareIncident.update({ where: { id: first.body.incidentId }, data: { status } });

    const second = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(second.body).toEqual({ malicious: true, incidentId: null });
  });

  it('answers 404 NO_ATTACHMENT for an email without a file', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await openAttachment(ctx, cookie, attempt.id, noFile.id);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NO_ATTACHMENT');
  });

  it('answers 404 NOT_IN_ATTEMPT for an email outside the attempt', async () => {
    const attempt = await attemptWith(ctx, userId, [harmless.id], 4);

    const res = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_IN_ATTEMPT');
  });

  it('answers 409 NOT_SERVED for an email that has not arrived yet', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    await ctx.db.attemptScenario.update({
      where: { attemptId_scenarioId: { attemptId: attempt.id, scenarioId: malicious.id } },
      data: { servedAt: null },
    });

    const res = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('NOT_SERVED');
    expect(await ctx.db.ransomwareIncident.count()).toBe(0);
  });

  it("answers 403 NOT_YOUR_ATTEMPT for another player's attempt", async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    const { cookie: bob } = await loginAs(ctx, 'bob@example.com');

    const res = await openAttachment(ctx, bob, attempt.id, malicious.id);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('NOT_YOUR_ATTEMPT');
  });

  it('answers 409 ATTEMPT_OVER once the day has ended', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    await ctx.db.dayAttempt.update({ where: { id: attempt.id }, data: { status: 'passed', endedAt: ctx.clock.current } });

    const res = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ATTEMPT_OVER');
  });

  it('a Safe verdict on a malicious attachment returns ransomwareIncidentId', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 4 });

    expect(res.status).toBe(200);
    expect(res.body.breach).toBe(malicious.answer.breachDamage);
    expect(res.body.dayFailed).toBe(false);
    const incident = await ctx.db.ransomwareIncident.findFirstOrThrow({ where: { attemptId: attempt.id } });
    expect(incident).toMatchObject({ scenarioId: malicious.id, status: 'open' });
    expect(res.body.ransomwareIncidentId).toBe(incident.id);
    expect(JSON.stringify(res.body)).not.toContain('solution');
  });

  it('a Safe verdict that pushes Breach to the limit fails the day and creates no incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    await ctx.db.dayAttempt.update({
      where: { id: attempt.id },
      data: { breach: BREACH_LIMIT - malicious.answer.breachDamage },
    });

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 4 });

    expect(res.status).toBe(200);
    expect(res.body.dayFailed).toBe(true);
    expect(res.body.breach).toBe(BREACH_LIMIT);
    expect(res.body).not.toHaveProperty('ransomwareIncidentId');
    expect(await ctx.db.ransomwareIncident.count()).toBe(0);
  });

  it('a Safe verdict after opening returns the incident already created', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 4 });

    expect(res.body.ransomwareIncidentId).toBe(opened.body.incidentId);
    expect(await ctx.db.ransomwareIncident.count()).toBe(1);
  });

  it('a Safe verdict after opening and solving returns no ransomwareIncidentId and creates no second incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    await ctx.db.ransomwareIncident.update({ where: { id: opened.body.incidentId }, data: { status: 'solved' } });

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 4 });

    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('ransomwareIncidentId');
    expect(res.body.breach).toBe(malicious.answer.breachDamage);
    expect(await ctx.db.ransomwareIncident.count()).toBe(1);
  });

  it('a Report verdict on a malicious attachment creates no incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'report', seconds: 4 });

    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('ransomwareIncidentId');
    expect(await ctx.db.ransomwareIncident.count()).toBe(0);
  });

  it('a Safe verdict on a harmless attachment creates no incident', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);

    const res = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: harmless.id, verdict: 'safe', seconds: 4 });

    expect(res.body).not.toHaveProperty('ransomwareIncidentId');
    expect(await ctx.db.ransomwareIncident.count()).toBe(0);
  });

  it('never sends the puzzle solution', async () => {
    const attempt = await attemptWith(ctx, userId, ids, 4);
    await ctx.db.ransomwareIncident.create({
      data: { attemptId: attempt.id, scenarioId: malicious.id, solution: 7, deadlineAt: new Date(ctx.clock.current.getTime() + 60_000) },
    });

    const opened = await openAttachment(ctx, cookie, attempt.id, malicious.id);
    const verdict = await giveVerdict(ctx, cookie, attempt.id, { scenarioId: malicious.id, verdict: 'safe', seconds: 4 });

    expect(JSON.stringify(opened.body)).not.toContain('solution');
    expect(JSON.stringify(verdict.body)).not.toContain('solution');
  });
});
