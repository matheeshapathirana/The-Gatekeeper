// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  MAX_RESENDS,
  OTP_TTL_MS,
  RESEND_GAP_MS,
  codesMatch,
  emailHint,
  generateCode,
  hashCode,
} from '../../src/auth/otp.js';

describe('otp', () => {
  it('uses the documented limits', () => {
    expect(OTP_TTL_MS).toBe(5 * 60 * 1000);
    expect(MAX_RESENDS).toBe(3);
    expect(RESEND_GAP_MS).toBe(60 * 1000);
  });

  it('generates six-digit codes, zero-padded', () => {
    for (let i = 0; i < 1000; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });

  it('hashes the challenge id and the code together with SHA-256', () => {
    expect(hashCode('a', '123456')).toBe(createHash('sha256').update('a123456').digest('hex'));
    expect(hashCode('a', '123456')).not.toBe(hashCode('b', '123456'));
  });

  it('compares hashes', () => {
    const hash = hashCode('a', '123456');
    expect(codesMatch(hash, hashCode('a', '123456'))).toBe(true);
    expect(codesMatch(hash, hashCode('a', '123457'))).toBe(false);
    expect(codesMatch(hash, 'short')).toBe(false);
  });

  it('hides most of the email address in the hint', () => {
    expect(emailHint('maya@gmail.com')).toBe('m•••@gmail.com');
    expect(emailHint('a@x.org')).toBe('a•••@x.org');
  });
});
