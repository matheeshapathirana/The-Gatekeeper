import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hashCode, OTP_TTL_MS, RESEND_GAP_MS } from '../../src/auth/otp.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, startLogin } from '../helpers/users.js';

describe('POST /api/auth/otp/resend', () => {
  let ctx: TestContext;
  let challengeId: string;
  let firstCode: string;

  const resend = (id: string = challengeId) =>
    request(ctx.app).post('/api/auth/otp/resend').send({ challengeId: id });

  beforeEach(async () => {
    ctx = await createTestContext();
    await createUser(ctx);
    ({ challengeId, code: firstCode } = await startLogin(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('answers 429 with Retry-After when asked again within 60 seconds', async () => {
    const res = await resend();

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(res.headers['retry-after'])).toBeLessThanOrEqual(60);
    expect(ctx.email.sent).toHaveLength(1);
  });

  it('after 60 seconds sends a new code, replaces the old one and extends the expiry', async () => {
    ctx.clock.advance(RESEND_GAP_MS);
    const res = await resend();

    expect(res.status).toBe(200);
    const expiresAt = new Date(ctx.clock.current.getTime() + OTP_TTL_MS);
    expect(res.body.expiresAt).toBe(expiresAt.toISOString());

    expect(ctx.email.sent).toHaveLength(2);
    const row = await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    expect(row.codeHash).toBe(hashCode(challengeId, ctx.email.last().code));
    if (ctx.email.last().code !== firstCode) {
      expect(row.codeHash).not.toBe(hashCode(challengeId, firstCode));
    }
    expect(row.expiresAt.getTime()).toBe(expiresAt.getTime());
    expect(row.resends).toBe(1);
    expect(row.attempts).toBe(0);
  });

  it('allows three resends and answers 429 to a fourth', async () => {
    for (let i = 0; i < 3; i++) {
      ctx.clock.advance(RESEND_GAP_MS);
      expect((await resend()).status).toBe(200);
    }
    ctx.clock.advance(RESEND_GAP_MS);
    const res = await resend();

    expect(res.status).toBe(429);
    expect(res.body.error.code).toBe('RATE_LIMITED');
    expect(ctx.email.sent).toHaveLength(4);
  });

  it('answers 410 once the challenge has expired', async () => {
    ctx.clock.advance(OTP_TTL_MS + 1);
    const res = await resend();

    expect(res.status).toBe(410);
    expect(res.body.error.code).toBe('CHALLENGE_EXPIRED');
  });

  it('answers 410 for an unknown, consumed or exhausted challenge', async () => {
    expect((await resend(randomUUID())).status).toBe(410);

    await ctx.db.loginChallenge.update({ where: { id: challengeId }, data: { attempts: 5 } });
    ctx.clock.advance(RESEND_GAP_MS);
    expect((await resend()).status).toBe(410);

    await ctx.db.loginChallenge.update({
      where: { id: challengeId },
      data: { attempts: 0, consumedAt: ctx.clock.current },
    });
    expect((await resend()).status).toBe(410);
  });

  it('answers 400 for a challenge id that is not a UUID', async () => {
    const res = await resend('abc');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });

  it('answers 503 and changes nothing when the email cannot be sent', async () => {
    const before = await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    ctx.clock.advance(RESEND_GAP_MS);
    ctx.email.failNext = true;
    const res = await resend();

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('EMAIL_UNAVAILABLE');
    const after = await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    expect(after.codeHash).toBe(before.codeHash);
    expect(after.resends).toBe(0);
    expect(after.expiresAt.getTime()).toBe(before.expiresAt.getTime());
  });
});
