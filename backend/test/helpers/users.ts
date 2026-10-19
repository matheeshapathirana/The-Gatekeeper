import request from 'supertest';
import { hashPassword } from '../../src/auth/passwords.js';
import type { TestContext } from './app.js';

export const PASSWORD = 'correct horse battery';

// bcrypt at cost 12 is slow on purpose, so hash once per test file and reuse it.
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

// Does step one of a login and returns what a player would see: the challenge id and the emailed code.
export async function startLogin(ctx: TestContext, email = 'ann@example.com') {
  const res = await request(ctx.app).post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login step one failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { challengeId: res.body.challengeId as string, code: ctx.email.last().code, body: res.body };
}
