// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const secret = 'a'.repeat(32);
const minimal = { DATABASE_URL: 'postgres://localhost:5432/x', JWT_SECRET: secret };

describe('loadConfig', () => {
  it('fills in the documented defaults', () => {
    expect(loadConfig(minimal)).toMatchObject({
      PORT: 3000,
      DATABASE_URL: 'postgres://localhost:5432/x',
      JWT_SECRET: secret,
      JWT_TTL_MINUTES: 120,
      COOKIE_SECURE: false,
      EMAIL_TRANSPORT: 'console',
      OUTBOUND_TIMEOUT_MS: 5000,
      BANANA_API_URL: 'https://marcconrad.com/uob/banana/api.php',
    });
  });

  it('rejects a BANANA_API_URL that is not a URL', () => {
    expect(() => loadConfig({ ...minimal, BANANA_API_URL: 'not a url' })).toThrow(/BANANA_API_URL/);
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
