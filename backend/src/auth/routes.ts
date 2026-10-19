import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { AppDeps } from '../app.js';
import { AppError } from '../errors.js';
import { parseBody } from '../validate.js';
import {
  MAX_ATTEMPTS,
  MAX_RESENDS,
  OTP_TTL_MS,
  RESEND_GAP_MS,
  emailHint,
  generateCode,
  hashCode,
} from './otp.js';
import { burnPasswordCheck, hashPassword, verifyPassword } from './passwords.js';
import { toPublicUser } from './publicUser.js';
import { loginSchema, registerSchema, resendSchema } from './schemas.js';

// Prisma reports a violated unique index as P2002.
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

const invalidCredentials = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');

const challengeGone = () =>
  new AppError(410, 'CHALLENGE_EXPIRED', 'This code has expired. Please sign in again.');

const emailUnavailable = () =>
  new AppError(503, 'EMAIL_UNAVAILABLE', "We couldn't send your code. Try again in a minute.");

export function createAuthRouter({ db, hibp, email, now = () => new Date() }: AppDeps): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const { email: address, displayName, password } = parseBody(registerSchema, req.body);

    const timesSeen = await hibp.timesSeen(password);
    if (timesSeen === null) {
      // Fail open: a Have I Been Pwned outage must not block signups.
      console.warn('hibp.unavailable');
    } else if (timesSeen > 0) {
      throw new AppError(
        422,
        'PASSWORD_BREACHED',
        'This password has appeared in known data breaches. Please choose another one.',
        { timesSeen },
      );
    }

    const passwordHash = await hashPassword(password);
    try {
      const user = await db.user.create({ data: { email: address, displayName, passwordHash } });
      res.status(201).json({ user: toPublicUser(user) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
      }
      throw error;
    }
  });

  // Step one of two: the password. Success emails a code and hands back a challenge to answer it.
  router.post('/login', async (req, res) => {
    const { email: address, password } = parseBody(loginSchema, req.body);

    const user = await db.user.findUnique({ where: { email: address } });
    if (!user) {
      await burnPasswordCheck(password);
      throw invalidCredentials();
    }
    if (!(await verifyPassword(password, user.passwordHash))) throw invalidCredentials();

    const challengeId = randomUUID();
    const code = generateCode();
    const expiresAt = new Date(now().getTime() + OTP_TTL_MS);
    await db.loginChallenge.create({
      data: { id: challengeId, userId: user.id, codeHash: hashCode(challengeId, code), expiresAt },
    });

    try {
      await email.sendOtp(user.email, code);
    } catch (error) {
      console.error('email.unavailable', error instanceof Error ? error.message : 'unknown error');
      await db.loginChallenge.delete({ where: { id: challengeId } });
      throw emailUnavailable();
    }

    res.json({ challengeId, expiresAt: expiresAt.toISOString(), emailHint: emailHint(user.email) });
  });

  router.post('/otp/resend', async (req, res) => {
    const { challengeId } = parseBody(resendSchema, req.body);

    const challenge = await db.loginChallenge.findUnique({
      where: { id: challengeId },
      include: { user: true },
    });
    const current = now();
    if (
      !challenge ||
      challenge.consumedAt ||
      challenge.attempts >= MAX_ATTEMPTS ||
      challenge.expiresAt <= current
    ) {
      throw challengeGone();
    }

    if (challenge.resends >= MAX_RESENDS) {
      throw new AppError(429, 'RATE_LIMITED', 'No more codes can be sent for this sign-in.');
    }

    // The schema has no "last sent" column; a code is always sent OTP_TTL_MS before it expires.
    const sinceLastSend = current.getTime() - (challenge.expiresAt.getTime() - OTP_TTL_MS);
    if (sinceLastSend < RESEND_GAP_MS) {
      const retryAfter = Math.ceil((RESEND_GAP_MS - sinceLastSend) / 1000);
      res
        .set('Retry-After', String(retryAfter))
        .status(429)
        .json({ error: { code: 'RATE_LIMITED', message: 'Please wait before asking for another code.' } });
      return;
    }

    // Send first: a failed send must leave the old code working.
    const code = generateCode();
    try {
      await email.sendOtp(challenge.user.email, code);
    } catch (error) {
      console.error('email.unavailable', error instanceof Error ? error.message : 'unknown error');
      throw emailUnavailable();
    }

    const expiresAt = new Date(current.getTime() + OTP_TTL_MS);
    await db.loginChallenge.update({
      where: { id: challengeId },
      data: { codeHash: hashCode(challengeId, code), expiresAt, resends: { increment: 1 } },
    });
    res.json({ expiresAt: expiresAt.toISOString() });
  });

  return router;
}
