import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const secret = 'a'.repeat(32);
const minimal = { DATABASE_URL: 'file:./x.db', JWT_SECRET: secret };

describe('loadConfig', () => {
  it('fills in the documented defaults', () => {
    expect(loadConfig(minimal)).toMatchObject({
      PORT: 3000,
      DATABASE_URL: 'file:./x.db',
      JWT_SECRET: secret,
      JWT_TTL_MINUTES: 120,
      COOKIE_SECURE: false,
      EMAIL_TRANSPORT: 'console',
      HIBP_API_URL: 'https://api.pwnedpasswords.com',
      OUTBOUND_TIMEOUT_MS: 5000,
    });
  });

  it('rejects a JWT secret shorter than 32 characters', () => {
    expect(() => loadConfig({ ...minimal, JWT_SECRET: 'a'.repeat(31) })).toThrow(/JWT_SECRET/);
  });

  it('requires RESEND_API_KEY when the email transport is resend', () => {
    expect(() => loadConfig({ ...minimal, EMAIL_TRANSPORT: 'resend' })).toThrow(/RESEND_API_KEY/);
    expect(
      loadConfig({ ...minimal, EMAIL_TRANSPORT: 'resend', RESEND_API_KEY: 're_x' }).RESEND_API_KEY,
    ).toBe('re_x');
  });

  it('reads COOKIE_SECURE="true" as true', () => {
    expect(loadConfig({ ...minimal, COOKIE_SECURE: 'true' }).COOKIE_SECURE).toBe(true);
  });

  it('reports every problem in one error', () => {
    expect(() => loadConfig({ JWT_SECRET: 'short' })).toThrow(/DATABASE_URL[\s\S]*JWT_SECRET|JWT_SECRET[\s\S]*DATABASE_URL/);
  });
});
