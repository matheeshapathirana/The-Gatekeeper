import { createHash, randomInt, timingSafeEqual } from 'node:crypto';

export const OTP_TTL_MS = 5 * 60 * 1000;
export const MAX_ATTEMPTS = 5;
export const MAX_RESENDS = 3;
export const RESEND_GAP_MS = 60 * 1000;

export function generateCode(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

// The plain code is never stored: only SHA-256 of the challenge id plus the code.
export function hashCode(challengeId: string, code: string): string {
  return createHash('sha256').update(challengeId + code).digest('hex');
}

export function codesMatch(expectedHash: string, candidateHash: string): boolean {
  const expected = Buffer.from(expectedHash);
  const candidate = Buffer.from(candidateHash);
  return expected.length === candidate.length && timingSafeEqual(expected, candidate);
}

// "maya@gmail.com" -> "m•••@gmail.com"
export function emailHint(email: string): string {
  return `${email.slice(0, 1)}•••${email.slice(email.lastIndexOf('@'))}`;
}
