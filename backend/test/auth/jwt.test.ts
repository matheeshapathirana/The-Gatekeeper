// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { SESSION_COOKIE, sessionCookieOptions, signSession, verifySession } from '../../src/auth/jwt.js';
import { loadConfig } from '../../src/config.js';

const config = loadConfig({ DATABASE_URL: 'postgres://localhost:5432/x', JWT_SECRET: 's'.repeat(40) });
const now = new Date('2026-10-19T12:00:00.000Z');
const seconds = Math.floor(now.getTime() / 1000);

function sign(overrides: Record<string, unknown> = {}, secret = config.JWT_SECRET, algorithm: 'HS256' | 'HS384' = 'HS256') {
  return jwt.sign({ sub: '42', ver: 0, iat: seconds, exp: seconds + 7200, ...overrides }, secret, { algorithm });
}

const base64url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

describe('session token', () => {
  it('round-trips the user id and token version', () => {
    const token = signSession({ userId: 42, tokenVersion: 3 }, config, now);

    expect(verifySession(token, config, now)).toEqual({ userId: 42, tokenVersion: 3 });
  });

  it('carries exactly sub, ver, iat and exp, valid for the configured two hours', () => {
    const claims = jwt.decode(signSession({ userId: 42, tokenVersion: 3 }, config, now)) as Record<string, unknown>;

    expect(Object.keys(claims).sort()).toEqual(['exp', 'iat', 'sub', 'ver']);
    expect(claims.sub).toBe('42');
    expect(claims.ver).toBe(3);
    expect((claims.exp as number) - (claims.iat as number)).toBe(7200);
  });

  it('rejects a token signed with another secret', () => {
    expect(verifySession(sign({}, 'another-secret-'.padEnd(40, 'x')), config, now)).toBeNull();
  });

  it('rejects an unsigned token that claims alg none', () => {
    const unsigned = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({ sub: '42', ver: 0, iat: seconds, exp: seconds + 7200 })}.`;

    expect(verifySession(unsigned, config, now)).toBeNull();
  });

  it('rejects a token signed with another algorithm, even with the right secret', () => {
    expect(verifySession(sign({}, config.JWT_SECRET, 'HS384'), config, now)).toBeNull();
  });

  it('rejects an expired token', () => {
    expect(verifySession(sign({ iat: seconds - 8000, exp: seconds - 10 }), config, now)).toBeNull();

    const token = signSession({ userId: 42, tokenVersion: 0 }, config, now);
    expect(verifySession(token, config, new Date(now.getTime() + 7201 * 1000))).toBeNull();
  });

  it.each([['an empty string', ''], ['garbage', 'not.a.token'], ['a bare word', 'abc']])('rejects %s', (_name, token) => {
    expect(verifySession(token, config, now)).toBeNull();
  });

  it.each([
    ['a non-numeric subject', { sub: 'abc' }],
    ['a missing subject', { sub: undefined }],
    ['a zero subject', { sub: '0' }],
    ['a non-numeric version', { ver: 'x' }],
    ['a missing version', { ver: undefined }],
  ])('rejects a correctly signed token with %s', (_name, overrides) => {
    expect(verifySession(sign(overrides), config, now)).toBeNull();
  });
});

describe('session cookie options', () => {
  it('is HttpOnly, SameSite=Strict, Path=/ and lives as long as the token', () => {
    expect(SESSION_COOKIE).toBe('gk_session');
    expect(sessionCookieOptions(config)).toEqual({
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 7200 * 1000,
      secure: false,
    });
  });

  it('is Secure when COOKIE_SECURE is true', () => {
    const secure = loadConfig({ DATABASE_URL: 'postgres://localhost:5432/x', JWT_SECRET: 's'.repeat(40), COOKIE_SECURE: 'true' });

    expect(sessionCookieOptions(secure).secure).toBe(true);
  });
});
