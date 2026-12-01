// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { hashCode, OTP_TTL_MS } from '../../src/auth/otp.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, PASSWORD } from '../helpers/users.js';

describe('POST /api/auth/login', () => {
  let ctx: TestContext;

  const login = (body?: unknown) => {
    const req = request(ctx.app).post('/api/auth/login');
    return body === undefined ? req : req.send(body as object);
  };

  beforeEach(async () => {
    ctx = await createTestContext();
    await createUser(ctx);
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('answers 200 with a challenge and emails exactly one six-digit code', async () => {
    const res = await login({ email: 'ann@example.com', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.challengeId).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.body.expiresAt).toBe(new Date(ctx.clock.current.getTime() + OTP_TTL_MS).toISOString());
    expect(res.body.emailHint).toBe('a•••@example.com');

    expect(ctx.email.sent).toHaveLength(1);
    expect(ctx.email.last().to).toBe('ann@example.com');
    expect(ctx.email.last().code).toMatch(/^\d{6}$/);
  });

  it('stores only a hash of the code, expiring in five minutes', async () => {
    const res = await login({ email: 'ann@example.com', password: PASSWORD });

    const row = await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: res.body.challengeId } });
    expect(row.codeHash).toBe(hashCode(row.id, ctx.email.last().code));
    expect(row.codeHash).toHaveLength(64);
    expect(row.expiresAt.getTime()).toBe(ctx.clock.current.getTime() + OTP_TTL_MS);
    expect(row.resends).toBe(0);
    expect(row.consumedAt).toBeNull();
  });

  it('treats email casing and surrounding spaces as the same account', async () => {
    const res = await login({ email: '  Ann@Example.COM ', password: PASSWORD });

    expect(res.status).toBe(200);
    expect(ctx.email.last().to).toBe('ann@example.com');
  });

  it('answers a wrong password and an unknown email identically, and sends nothing', async () => {
    const wrongPassword = await login({ email: 'ann@example.com', password: 'not the password!' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(unknownEmail.status).toBe(wrongPassword.status);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(ctx.email.sent).toHaveLength(0);
    expect(await ctx.db.loginChallenge.count()).toBe(0);
  });

  it('spends bcrypt time on an unknown email too', async () => {
    const started = performance.now();
    await login({ email: 'nobody@example.com', password: PASSWORD });

    expect(performance.now() - started).toBeGreaterThan(50);
  });

  it('answers 503 EMAIL_UNAVAILABLE and leaves no challenge when the email cannot be sent', async () => {
    ctx.email.failNext = true;
    const res = await login({ email: 'ann@example.com', password: PASSWORD });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('EMAIL_UNAVAILABLE');
    expect(await ctx.db.loginChallenge.count()).toBe(0);
  });

  it.each([
    ['email that is a number', { email: 123, password: PASSWORD }],
    ['missing password', { email: 'ann@example.com' }],
    ['empty password', { email: 'ann@example.com', password: '' }],
    ['password that is an object', { email: 'ann@example.com', password: { a: 1 } }],
    ['no body', undefined],
  ])('answers 400 VALIDATION for %s', async (_name, body) => {
    const res = await login(body);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
  });
});
