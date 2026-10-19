import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { verifySession } from '../../src/auth/jwt.js';
import { OTP_TTL_MS } from '../../src/auth/otp.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, startLogin } from '../helpers/users.js';

describe('POST /api/auth/otp/verify', () => {
  let ctx: TestContext;
  let userId: number;
  let challengeId: string;
  let code: string;

  const verify = (body: object) => request(ctx.app).post('/api/auth/otp/verify').send(body);
  const wrongCode = () => (code === '000000' ? '111111' : '000000');
  const sessionCookie = (res: request.Response) =>
    (res.headers['set-cookie'] as unknown as string[] | undefined)?.find((c) => c.startsWith('gk_session='));

  beforeEach(async () => {
    ctx = await createTestContext();
    userId = (await createUser(ctx)).id;
    ({ challengeId, code } = await startLogin(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('answers 200 with the public user and a session cookie that carries the user id', async () => {
    const res = await verify({ challengeId, code });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: userId, email: 'ann@example.com', displayName: 'Ann Lee' } });

    const cookie = sessionCookie(res);
    expect(cookie).toBeDefined();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Strict');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Max-Age=7200');
    expect(cookie).not.toContain('Secure');

    const token = /^gk_session=([^;]+)/.exec(cookie ?? '')?.[1] ?? '';
    expect(verifySession(token, ctx.config, ctx.clock.current)).toEqual({ userId, tokenVersion: 0 });
  });

  it('never returns the code or its hash, and marks the challenge consumed', async () => {
    const res = await verify({ challengeId, code });

    const row = await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } });
    expect(row.consumedAt?.getTime()).toBe(ctx.clock.current.getTime());
    expect(JSON.stringify(res.body)).not.toContain(row.codeHash);
    expect(JSON.stringify(res.body)).not.toContain(`"${code}"`);
  });

  it('counts down the attempts left on wrong codes, then rejects even the right code', async () => {
    for (const attemptsLeft of [4, 3, 2, 1, 0]) {
      const res = await verify({ challengeId, code: wrongCode() });

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_CODE');
      expect(res.body.error.details).toEqual({ attemptsLeft });
      expect(sessionCookie(res)).toBeUndefined();
    }

    const sixth = await verify({ challengeId, code });
    expect(sixth.status).toBe(410);
    expect(sixth.body.error.code).toBe('CHALLENGE_EXPIRED');
    expect(sessionCookie(sixth)).toBeUndefined();
  });

  it('lets only five of many simultaneous wrong guesses through', async () => {
    const responses = await Promise.all(
      Array.from({ length: 12 }, () => verify({ challengeId, code: wrongCode() })),
    );

    expect(responses.filter((r) => r.status === 401)).toHaveLength(5);
    expect(responses.filter((r) => r.status === 410)).toHaveLength(7);
    expect((await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } })).attempts).toBe(5);
  });

  it('answers 410 when the same code is used a second time', async () => {
    expect((await verify({ challengeId, code })).status).toBe(200);

    const second = await verify({ challengeId, code });
    expect(second.status).toBe(410);
    expect(sessionCookie(second)).toBeUndefined();
  });

  it('issues exactly one session when the same correct code arrives twice at once', async () => {
    const responses = await Promise.all([verify({ challengeId, code }), verify({ challengeId, code })]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 410]);
    expect(responses.filter((r) => sessionCookie(r))).toHaveLength(1);
  });

  it('answers 410 once the challenge has expired', async () => {
    ctx.clock.advance(OTP_TTL_MS + 1);

    expect((await verify({ challengeId, code })).status).toBe(410);
  });

  it('answers 410 for a challenge that does not exist', async () => {
    expect((await verify({ challengeId: randomUUID(), code })).status).toBe(410);
  });

  it.each([
    ['a challenge id that is not a UUID', () => ({ challengeId: 'abc', code })],
    ['a code that is a number', () => ({ challengeId, code: Number(code) })],
    ['a code that is not six digits', () => ({ challengeId, code: '12345' })],
    ['a code with letters', () => ({ challengeId, code: 'abcdef' })],
    ['an empty body', () => ({})],
  ])('answers 400 VALIDATION for %s, without using up an attempt', async (_name, body) => {
    const res = await verify(body());

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION');
    expect((await ctx.db.loginChallenge.findUniqueOrThrow({ where: { id: challengeId } })).attempts).toBe(0);
  });
});
