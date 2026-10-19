import type { CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import type { Config } from '../config.js';

export const SESSION_COOKIE = 'gk_session';

export interface SessionClaims {
  userId: number;
  tokenVersion: number;
}

const toSeconds = (date: Date) => Math.floor(date.getTime() / 1000);

// No personal data in the payload: a JWT is only encoded, not encrypted.
export function signSession({ userId, tokenVersion }: SessionClaims, config: Config, now: Date): string {
  const issuedAt = toSeconds(now);
  return jwt.sign(
    { sub: String(userId), ver: tokenVersion, iat: issuedAt, exp: issuedAt + config.JWT_TTL_MINUTES * 60 },
    config.JWT_SECRET,
    { algorithm: 'HS256' },
  );
}

// Returns null for anything that is not a currently valid token of ours.
export function verifySession(token: string, config: Config, now: Date): SessionClaims | null {
  try {
    const payload = jwt.verify(token, config.JWT_SECRET, {
      algorithms: ['HS256'],
      clockTimestamp: toSeconds(now),
    });
    if (typeof payload === 'string') return null;

    const userId = Number(payload.sub);
    const tokenVersion = payload.ver;
    if (!Number.isInteger(userId) || userId <= 0) return null;
    if (typeof tokenVersion !== 'number' || !Number.isInteger(tokenVersion)) return null;
    return { userId, tokenVersion };
  } catch {
    return null;
  }
}

export function sessionCookieOptions(config: Config): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
    maxAge: config.JWT_TTL_MINUTES * 60 * 1000,
    secure: config.COOKIE_SECURE,
  };
}
