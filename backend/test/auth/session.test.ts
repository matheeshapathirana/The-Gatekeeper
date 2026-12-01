// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { signSession } from '../../src/auth/jwt.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { loginAs } from '../helpers/users.js';

describe('protected routes', () => {
  let ctx: TestContext;
  let cookie: string;
  let userId: number;

  const me = (cookieHeader?: string) => {
    const req = request(ctx.app).get('/api/auth/me');
    return cookieHeader === undefined ? req : req.set('Cookie', cookieHeader);
  };
  const post = (path: string, cookieHeader?: string) => {
    const req = request(ctx.app).post(path);
    return cookieHeader === undefined ? req : req.set('Cookie', cookieHeader);
  };
  const clearsSessionCookie = (res: request.Response) =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? []).some((c) =>
      c.startsWith('gk_session=;'),
    );
  const tokenOf = (cookieHeader: string) => cookieHeader.slice('gk_session='.length);
  const seconds = () => Math.floor(ctx.clock.current.getTime() / 1000);

  beforeEach(async () => {
    ctx = await createTestContext();
    ({ cookie, user: { id: userId } } = await loginAs(ctx));
  });
  afterAll(async () => {
    await ctx.close();
  });

  describe('GET /api/auth/me', () => {
    it('answers 200 with the public user', async () => {
      const res = await me(cookie);

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ user: { id: userId, email: 'ann@example.com', displayName: 'Ann Lee' } });
    });

    it('answers 401 UNAUTHENTICATED without a cookie', async () => {
      const res = await me();

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    describe('answers 401 and clears the cookie for', () => {
      const forged: [string, () => string][] = [
        ['a tampered signature', () => `${tokenOf(cookie).slice(0, -1)}${tokenOf(cookie).endsWith('A') ? 'B' : 'A'}`],
        ['a token signed with another secret', () => jwt.sign({ sub: '1', ver: 0 }, 'another-secret-'.padEnd(40, 'x'))],
        [
          'an unsigned token claiming alg none',
          () => {
            const part = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
            return `${part({ alg: 'none', typ: 'JWT' })}.${part({ sub: String(userId), ver: 0, exp: seconds() + 3600 })}.`;
          },
        ],
        [
          'a correctly signed token with a non-numeric subject',
          () => jwt.sign({ sub: 'abc', ver: 0, iat: seconds(), exp: seconds() + 3600 }, ctx.config.JWT_SECRET),
        ],
        ['a token for a user that does not exist', () => signSession({ userId: 999_999, tokenVersion: 0 }, ctx.config, ctx.clock.current)],
        ['garbage', () => 'not-a-token'],
      ];

      it.each(forged)('%s', async (_name, makeToken) => {
        const res = await me(`gk_session=${makeToken()}`);

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHENTICATED');
        expect(clearsSessionCookie(res)).toBe(true);
      });

      it('an expired token', async () => {
        ctx.clock.advance(2 * 3600 * 1000 + 1000);
        const res = await me(cookie);

        expect(res.status).toBe(401);
        expect(clearsSessionCookie(res)).toBe(true);
      });

      it('a user who has been deleted', async () => {
        await ctx.db.loginChallenge.deleteMany();
        await ctx.db.user.delete({ where: { id: userId } });
        const res = await me(cookie);

        expect(res.status).toBe(401);
        expect(clearsSessionCookie(res)).toBe(true);
      });
    });
  });

  describe('POST /api/auth/logout', () => {
    it('answers 204 and clears the cookie', async () => {
      const res = await post('/api/auth/logout', cookie);

      expect(res.status).toBe(204);
      expect(clearsSessionCookie(res)).toBe(true);
    });

    it('answers 401 without a cookie', async () => {
      expect((await post('/api/auth/logout')).status).toBe(401);
    });
  });

  describe('POST /api/auth/logout-all', () => {
    it('answers 204, clears the cookie and raises the token version by one', async () => {
      const res = await post('/api/auth/logout-all', cookie);

      expect(res.status).toBe(204);
      expect(clearsSessionCookie(res)).toBe(true);
      expect((await ctx.db.user.findUniqueOrThrow({ where: { id: userId } })).tokenVersion).toBe(1);
    });

    it('stops every earlier session, including one on another device, but not a new login', async () => {
      const { cookie: otherDevice } = await loginAs(ctx);
      expect((await me(otherDevice)).status).toBe(200);

      await post('/api/auth/logout-all', cookie);

      expect((await me(cookie)).status).toBe(401);
      expect((await me(otherDevice)).status).toBe(401);

      ctx.clock.advance(61_000);
      const { cookie: fresh } = await loginAs(ctx);
      expect((await me(fresh)).status).toBe(200);
    });

    it('answers 401 without a cookie', async () => {
      expect((await post('/api/auth/logout-all')).status).toBe(401);
    });
  });
});
