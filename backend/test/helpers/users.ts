import request from 'supertest';
import { hashPassword } from '../../src/auth/passwords.js';
import type { TestContext } from './app.js';

export const PASSWORD = 'correct horse battery';

let cachedHash: string | undefined;

export async function createUser(
  ctx: TestContext,
  overrides: { email?: string; displayName?: string } = {},
) {
  cachedHash ??= await hashPassword(PASSWORD);
  return ctx.db.user.create({
    data: {
      email: overrides.email ?? 'ann@example.com',
      displayName: overrides.displayName ?? 'Ann Lee',
      passwordHash: cachedHash,
    },
  });
}

export async function loginAs(ctx: TestContext, email = 'ann@example.com') {
  const user =
    (await ctx.db.user.findUnique({ where: { email } })) ?? (await createUser(ctx, { email }));
  const { challengeId, code } = await startLogin(ctx, email);
  const res = await request(ctx.app).post('/api/auth/otp/verify').send({ challengeId, code });
  if (res.status !== 200) throw new Error(`login step two failed: ${res.status} ${JSON.stringify(res.body)}`);

  const setCookie = res.headers['set-cookie'] as unknown as string[];
  const cookie = setCookie.find((c) => c.startsWith('gk_session='))?.split(';')[0];
  if (!cookie) throw new Error('no session cookie was set');
  return { cookie, user };
}

export async function startLogin(ctx: TestContext, email = 'ann@example.com') {
  const res = await request(ctx.app).post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login step one failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { challengeId: res.body.challengeId as string, code: ctx.email.last().code, body: res.body };
}
