import type { Request } from 'express';
import type { AppDeps } from '../app.js';
import { authedUser } from '../auth/requireAuth.js';
import { AppError } from '../errors.js';

export const attemptOver = () => new AppError(409, 'ATTEMPT_OVER', 'This day has already ended.');

export function createAttemptGuards({ db }: AppDeps) {
  // An attempt that exists and belongs to the player, whether or not it is still being played.
  async function ownedAttempt(req: Request) {
    const user = authedUser(req);
    const attempt = await db.dayAttempt.findUnique({ where: { id: String(req.params.id) } });
    if (!attempt) throw new AppError(404, 'ATTEMPT_NOT_FOUND', 'No such attempt.');
    if (attempt.userId !== user.id) throw new AppError(403, 'NOT_YOUR_ATTEMPT', 'This attempt belongs to another player.');
    return { user, attempt };
  }

  // Routes that change a day act on one that is still being played.
  async function playingAttempt(req: Request) {
    const owned = await ownedAttempt(req);
    if (owned.attempt.status !== 'playing') throw attemptOver();
    return owned;
  }

  return { ownedAttempt, playingAttempt };
}
