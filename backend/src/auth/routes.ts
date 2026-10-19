import { Router } from 'express';
import type { AppDeps } from '../app.js';
import { AppError } from '../errors.js';
import { parseBody } from '../validate.js';
import { hashPassword } from './passwords.js';
import { toPublicUser } from './publicUser.js';
import { registerSchema } from './schemas.js';

// Prisma reports a violated unique index as P2002.
function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export function createAuthRouter({ db, hibp }: AppDeps): Router {
  const router = Router();

  router.post('/register', async (req, res) => {
    const { email, displayName, password } = parseBody(registerSchema, req.body);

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
      const user = await db.user.create({ data: { email, displayName, passwordHash } });
      res.status(201).json({ user: toPublicUser(user) });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
      }
      throw error;
    }
  });

  return router;
}
