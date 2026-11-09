import { Router, type Request } from 'express';
import type { AppDeps } from '../app.js';
import { authedUser, createRequireAuth } from '../auth/requireAuth.js';
import { AppError } from '../errors.js';
import { parseBody } from '../validate.js';
import { dayRules, type Day } from './dayRules.js';
import { leaderboard, playerProgress } from './progress.js';
import { pickScenarios, toPublicScenario } from './publicScenario.js';
import { finishAttemptSchema, startAttemptSchema, verdictSchema } from './schemas.js';
import { BREACH_LIMIT, judgeVerdict } from './scoring.js';
import { attemptSummary } from './summary.js';

// A client's clock and ours drift a little, so a day may be finished this long before its time is up.
const CLOCK_TOLERANCE_MS = 2000;

const attemptOver = () => new AppError(409, 'ATTEMPT_OVER', 'This day has already ended.');

export function createGameRouter(deps: AppDeps): Router {
  const { db, now = () => new Date() } = deps;
  const router = Router();
  router.use(createRequireAuth(deps));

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

  // The furthest day this player may start (the one after their highest passed day, never past day 5),
  // their best score per day, accuracy per red-flag topic and leaderboard score.
  router.get('/progress', async (req, res) => {
    res.json(await playerProgress(db, authedUser(req).id));
  });

  // The top 10 by leaderboard score, plus the player's own row when they rank lower.
  router.get('/leaderboard', async (req, res) => {
    res.json(await leaderboard(db, authedUser(req).id));
  });

  router.post('/attempts', async (req, res) => {
    const user = authedUser(req);
    const { day } = parseBody(startAttemptSchema, req.body);

    // Days unlock in order: day N needs a passed attempt on day N − 1.
    if (day > 1) {
      const passed = await db.dayAttempt.findFirst({
        where: { userId: user.id, day: day - 1, status: 'passed' },
        select: { id: true },
      });
      if (!passed) throw new AppError(403, 'DAY_LOCKED', `Pass day ${day - 1} to unlock day ${day}.`);
    }

    const rule = dayRules[day];
    const pool = await db.scenario.findMany({ where: { day }, select: { id: true, isPhishing: true } });
    if (pool.length < rule.emailCount) {
      throw new AppError(503, 'DAY_NOT_READY', `Day ${day} is not available yet.`);
    }

    const chosen = pickScenarios(pool, rule.emailCount);
    const attempt = await db.dayAttempt.create({
      data: {
        userId: user.id,
        day,
        startedAt: now(),
        attemptScenarios: { create: chosen.map(({ id }, position) => ({ scenarioId: id, position })) },
      },
    });

    res.status(201).json({ attemptId: attempt.id, day, ...rule });
  });

  router.get('/attempts/:id/next', async (req, res) => {
    const { user, attempt } = await playingAttempt(req);

    // Claim the next unserved email. The servedAt guard means two quick calls never serve the
    // same one: whoever loses the race simply tries the next position.
    for (;;) {
      const next = await db.attemptScenario.findFirst({
        where: { attemptId: attempt.id, servedAt: null },
        orderBy: { position: 'asc' },
        select: { scenarioId: true, scenario: { select: { id: true, kind: true, content: true } } },
      });
      if (!next) {
        res.status(204).end();
        return;
      }

      const servedAt = now();
      const { count } = await db.attemptScenario.updateMany({
        where: { attemptId: attempt.id, scenarioId: next.scenarioId, servedAt: null },
        data: { servedAt },
      });
      if (count === 1) {
        res.json({ scenario: toPublicScenario(next.scenario, { displayName: user.displayName, now: servedAt }) });
        return;
      }
    }
  });

  router.post('/attempts/:id/verdicts', async (req, res) => {
    const { attempt } = await playingAttempt(req);
    const { scenarioId, verdict, seconds } = parseBody(verdictSchema, req.body);

    const slot = await db.attemptScenario.findUnique({
      where: { attemptId_scenarioId: { attemptId: attempt.id, scenarioId } },
      include: { scenario: true },
    });
    if (!slot) throw new AppError(404, 'NOT_IN_ATTEMPT', 'That email is not part of this day.');
    if (!slot.servedAt) throw new AppError(409, 'NOT_SERVED', 'That email has not arrived yet.');

    const { scenario } = slot;
    if (verdict === 'signed_in' && scenario.kind !== 'login_page') {
      throw new AppError(400, 'VALIDATION', 'Sign in is only possible on a login page.', { fields: ['verdict'] });
    }

    const judgement = judgeVerdict(scenario, verdict, seconds);

    // The verdict row and the attempt totals change together or not at all. Neither statement
    // can fail on a conflict, so the transaction only ever rolls back from an AppError thrown here.
    // Malicious attachments (ransomware) arrive with Day 4 in Phase 3.
    const updated = await db.$transaction(async (tx) => {
      // The unique (attempt, scenario) index decides which of two racing verdicts counts.
      const { count } = await tx.verdict.createMany({
        data: { attemptId: attempt.id, scenarioId, verdict, seconds, ...judgement },
        skipDuplicates: true,
      });
      if (count === 0) throw new AppError(409, 'ALREADY_DECIDED', 'You have already decided on that email.');

      const [totals] = await tx.dayAttempt.updateManyAndReturn({
        where: { id: attempt.id, status: 'playing' },
        data: { score: { increment: judgement.scoreDelta }, breach: { increment: judgement.breachDelta } },
      });
      // Another request ended the day after playingAttempt() looked.
      if (!totals) throw attemptOver();
      if (totals.breach < BREACH_LIMIT) return totals;

      return tx.dayAttempt.update({
        where: { id: attempt.id },
        data: { breach: BREACH_LIMIT, status: 'failed', failReason: 'breach', endedAt: now() },
      });
    });

    res.json({
      ...judgement,
      score: updated.score,
      breach: updated.breach,
      redFlags: scenario.redFlags,
      explanation: scenario.explanation,
      dayFailed: updated.status === 'failed',
    });
  });

  router.post('/attempts/:id/finish', async (req, res) => {
    const { attempt } = await ownedAttempt(req);
    const { reason } = parseBody(finishAttemptSchema, req.body);

    // A day that has already ended just reports how it went, so a retried request is harmless.
    if (attempt.status !== 'playing') {
      res.json(await attemptSummary(db, attempt));
      return;
    }

    const { emailCount, clockSeconds } = dayRules[attempt.day as Day];
    if (reason === 'all_decided') {
      const decided = await db.verdict.count({ where: { attemptId: attempt.id } });
      if (decided !== emailCount) throw new AppError(409, 'NOT_ALL_DECIDED', 'Some emails are still waiting for a decision.');
    } else if (now().getTime() - attempt.startedAt.getTime() < clockSeconds * 1000 - CLOCK_TOLERANCE_MS) {
      throw new AppError(409, 'TOO_EARLY', 'The day is not over yet.');
    }

    // Only one of two simultaneous finishes matches a playing row; the other reads the winner's result.
    const [passed] = await db.dayAttempt.updateManyAndReturn({
      where: { id: attempt.id, status: 'playing' },
      data: { status: 'passed', endedAt: now() },
    });
    const final = passed ?? (await db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } }));

    res.json(await attemptSummary(db, final));
  });

  return router;
}
