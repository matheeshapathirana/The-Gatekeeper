// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RESEND_GAP_MS } from '../../src/auth/otp.js';
import { createTestContext, type TestContext } from '../helpers/app.js';
import { createUser, PASSWORD, startLogin } from '../helpers/users.js';

describe('audit log: sign-up and sign-in events', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.close();
  });

  const audit = (event: string) => ctx.db.auditLog.findMany({ where: { event }, orderBy: { id: 'asc' } });
  const verify = (body: object) => request(ctx.app).post('/api/auth/otp/verify').send(body);

  it('registering writes a user.registered row for the new user', async () => {
    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ email: 'ann@example.com', displayName: 'Ann Lee', password: PASSWORD });

    const rows = await audit('user.registered');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: res.body.user.id, detail: {} });
  });

  it('a rejected registration writes nothing', async () => {
    await createUser(ctx);

    const res = await request(ctx.app)
      .post('/api/auth/register')
      .send({ email: 'ann@example.com', displayName: 'Ann Lee', password: PASSWORD });

    expect(res.status).toBe(409);
    expect(await ctx.db.auditLog.count()).toBe(0);
  });

  it('a correct password writes otp.sent with the challenge and never the code', async () => {
    const user = await createUser(ctx);

    const { challengeId, code } = await startLogin(ctx);

    const rows = await audit('otp.sent');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: user.id, detail: { challengeId } });
    expect(JSON.stringify(rows[0].detail)).not.toContain(code);
  });

  it('a wrong password writes nothing', async () => {
    await createUser(ctx);

    const res = await request(ctx.app).post('/api/auth/login').send({ email: 'ann@example.com', password: 'not the password' });

    expect(res.status).toBe(401);
    expect(await ctx.db.auditLog.count()).toBe(0);
  });

  it('a code that could not be emailed writes no otp.sent', async () => {
    await createUser(ctx);
    ctx.email.failNext = true;

    const res = await request(ctx.app).post('/api/auth/login').send({ email: 'ann@example.com', password: PASSWORD });

    expect(res.status).toBe(503);
    expect(await audit('otp.sent')).toHaveLength(0);
  });

  it('a resent code writes a second otp.sent', async () => {
    await createUser(ctx);
    const { challengeId } = await startLogin(ctx);
    ctx.clock.advance(RESEND_GAP_MS);

    const res = await request(ctx.app).post('/api/auth/otp/resend').send({ challengeId });

    expect(res.status).toBe(200);
    const rows = await audit('otp.sent');
    expect(rows).toHaveLength(2);
    expect(JSON.stringify(rows[1].detail)).not.toContain(ctx.email.last().code);
  });

  it('a wrong code writes otp.failed and never the guess', async () => {
    const user = await createUser(ctx);
    const { challengeId, code } = await startLogin(ctx);
    const guess = code === '000000' ? '111111' : '000000';

    const res = await verify({ challengeId, code: guess });

    expect(res.status).toBe(401);
    const rows = await audit('otp.failed');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: user.id, detail: { challengeId } });
    expect(JSON.stringify(rows[0].detail)).not.toContain(guess);
    expect(await audit('user.loggedIn')).toHaveLength(0);
  });

  it('the right code writes user.loggedIn', async () => {
    const user = await createUser(ctx);
    const { challengeId, code } = await startLogin(ctx);

    const res = await verify({ challengeId, code });

    expect(res.status).toBe(200);
    const rows = await audit('user.loggedIn');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: user.id, detail: {} });
  });
});
