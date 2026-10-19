import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestContext, type TestContext } from '../helpers/app.js';

const valid = {
  email: 'ann@example.com',
  displayName: 'Ann Lee',
  password: 'correct horse battery',
};

describe('POST /api/auth/register', () => {
  let ctx: TestContext;

  const register = (body?: unknown) => {
    const req = request(ctx.app).post('/api/auth/register');
    return body === undefined ? req : req.send(body as object);
  };

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  it('creates the user and answers 201 with the public user only', async () => {
    const res = await register(valid);

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      email: 'ann@example.com',
      displayName: 'Ann Lee',
    });
    expect(JSON.stringify(res.body)).not.toMatch(/password|hash/i);

    const row = await ctx.db.user.findUniqueOrThrow({ where: { email: 'ann@example.com' } });
    expect(row.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(row.passwordHash).not.toContain(valid.password);
  });

  it('stores the email trimmed and lower-cased', async () => {
    const res = await register({ ...valid, email: '  Ann@Example.COM ' });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('ann@example.com');
    expect(await ctx.db.user.count({ where: { email: 'ann@example.com' } })).toBe(1);
  });

  it('answers 409 EMAIL_TAKEN for the same email in a different case', async () => {
    await register(valid);
    const res = await register({ ...valid, email: 'ANN@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
    expect(await ctx.db.user.count()).toBe(1);
  });

  it('lets exactly one of two simultaneous registrations for one email win', async () => {
    const [a, b] = await Promise.all([register(valid), register(valid)]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await ctx.db.user.count()).toBe(1);
  });

  it('answers 422 PASSWORD_BREACHED with timesSeen and creates no user', async () => {
    ctx.hibp.result = 3;
    const res = await register(valid);

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PASSWORD_BREACHED');
    expect(res.body.error.details).toEqual({ timesSeen: 3 });
    expect(await ctx.db.user.count()).toBe(0);
    expect(ctx.hibp.asked).toEqual([valid.password]);
  });

  it('still registers when the breach check is unavailable (fails open)', async () => {
    ctx.hibp.result = null;
    const res = await register(valid);

    expect(res.status).toBe(201);
    expect(await ctx.db.user.count()).toBe(1);
  });

  describe('answers 400 VALIDATION and never echoes the password', () => {
    const cases: [string, unknown][] = [
      ['password of 11 characters', { ...valid, password: 'abcdefghijk' }],
      ['password of 65 characters', { ...valid, password: 'a'.repeat(65) }],
      ['password under 64 characters but over 72 bytes', { ...valid, password: '€'.repeat(40) }],
      ['display name of 1 character', { ...valid, displayName: 'A' }],
      ['display name of 25 characters', { ...valid, displayName: 'A'.repeat(25) }],
      ['display name with markup', { ...valid, displayName: '<b>x</b>' }],
      ['email of 255 characters', { ...valid, email: `${'a'.repeat(243)}@example.com` }],
      ['email that is not an email', { ...valid, email: 'not-an-email' }],
      ['email that is a number', { ...valid, email: 123 }],
      ['password that is an array', { ...valid, password: ['correct horse battery'] }],
      ['empty object', {}],
      ['no body at all', undefined],
    ];

    it.each(cases)('%s', async (_name, body) => {
      const res = await register(body);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION');
      expect(JSON.stringify(res.body)).not.toContain('correct horse battery');
      expect(await ctx.db.user.count()).toBe(0);
    });
  });
});
