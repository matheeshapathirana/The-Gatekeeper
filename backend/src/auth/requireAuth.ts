import type { Request, RequestHandler } from 'express';
import type { AppDeps } from '../app.js';
import { AppError } from '../errors.js';
import { SESSION_COOKIE, sessionCookieOptions, verifySession } from './jwt.js';
import type { PublicUser } from './publicUser.js';

declare global {
  namespace Express {
    interface Request {
      // Set by requireAuth on protected routes.
      user?: PublicUser;
    }
  }
}

const unauthenticated = () => new AppError(401, 'UNAUTHENTICATED', 'Please sign in.');

// The signed-in user of a request that went through requireAuth.
export function authedUser(req: Request): PublicUser {
  if (!req.user) throw unauthenticated();
  return req.user;
}

// Cookie -> signature and expiry -> user still exists -> token version still current.
export function createRequireAuth({ db, config, now = () => new Date() }: AppDeps): RequestHandler {
  return async (req, res, next) => {
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string') throw unauthenticated();

    const claims = verifySession(token, config, now());
    const user = claims ? await db.user.findUnique({ where: { id: claims.userId } }) : null;

    if (!claims || !user || user.tokenVersion !== claims.tokenVersion) {
      res.clearCookie(SESSION_COOKIE, sessionCookieOptions(config));
      throw unauthenticated();
    }

    req.user = { id: user.id, email: user.email, displayName: user.displayName };
    next();
  };
}
