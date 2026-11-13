import { Router } from 'express';
import type { RouteDeps } from '../app.js';
import { authedUser, createRequireAuth } from '../auth/requireAuth.js';
import { AppError } from '../errors.js';
import { parseBody } from '../validate.js';
import { announceDayCompleted } from './announce.js';
import { dayRules, type Day } from './dayRules.js';
import { attemptOver, createAttemptGuards } from './guards.js';
import { leaderboardFor } from './leaderboard.js';
import { expireIfDue, SOLVED_CLOCK_BONUS_SECONDS, triggerIncident } from './incidents.js';
import { createRansomwareRouter } from './ransomwareRoutes.js';
import { pickScenarios, toPublicScenario } from './publicScenario.js';
import { finishAttemptSchema, startAttemptSchema, verdictSchema } from './schemas.js';
import { BREACH_LIMIT, judgeVerdict } from './scoring.js';
import { attemptSummary } from './summary.js';

// A client's clock and ours drift a little, so a day may be finished this long before its time is up.
const CLOCK_TOLERANCE_MS = 2000;

export function createGameRouter(deps: RouteDeps): Router {
  const { db, events, now = () => new Date() } = deps;
  const { ownedAttempt, playingAttempt } = createAttemptGuards(deps);
  const router = Router();
  router.use(createRequireAuth(deps));
  router.use(createRansomwareRouter(deps));

  // The furthest day this player may start: the one after their highest passed day, never past day 5.
  router.get('/progress', async (req, res) => {
    const user = authedUser(req);
    const best = await db.dayAttempt.findFirst({
      where: { userId: user.id, status: 'passed' },
      orderBy: { day: 'desc' },
      select: { day: true },
    });
    res.json({ unlockedDay: Math.min(5, (best?.day ?? 0) + 1) });
  });

  // The top 10 with your row marked, and your own row when you rank below 10.
  router.get('/leaderboard', async (req, res) => {
    res.json(await leaderboardFor(db, authedUser(req).id));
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
    const { user, attempt } = await playingAttempt(req);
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

    // The verdict row, the attempt totals and any ransomware incident change together or not at all.
    // None of these writes can fail on a conflict (the verdict and incident inserts skip duplicates), so the
    // transaction only ever rolls back from an AppError thrown here.
    const { updated, triggered } = await db.$transaction(async (tx) => {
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

      const updated =
        totals.breach < BREACH_LIMIT
          ? totals
          : await tx.dayAttempt.update({
              where: { id: attempt.id },
              data: { breach: BREACH_LIMIT, status: 'failed', failReason: 'breach', endedAt: now() },
            });

      // Trusting an email with a malicious file locks the screen, unless the breach just ended the day.
      // Safe and Sign in both count as trusting it.
      const trusted = verdict === 'safe' || verdict === 'signed_in';
      const triggered =
        trusted && scenario.maliciousAttachment && updated.status === 'playing'
          ? await triggerIncident(tx, attempt.id, scenarioId, now())
          : null;
      return { updated, triggered };
    });
    const incident = triggered?.incident;

    // Announced only now that the verdict is committed: the audit log and the topic stats react to these.
    await events.emit('verdict.recorded', {
      userId: user.id,
      attemptId: attempt.id,
      scenarioId,
      category: scenario.category,
      correct: judgement.correct,
    });
    if (triggered?.created) {
      await events.emit('ransomware.triggered', { userId: user.id, attemptId: attempt.id, incidentId: triggered.incident.id });
    }
    if (updated.status === 'failed') await announceDayCompleted(events, updated);

    res.json({
      ...judgement,
      score: updated.score,
      breach: updated.breach,
      redFlags: scenario.redFlags,
      explanation: scenario.explanation,
      dayFailed: updated.status === 'failed',
      // Only an incident that is still open has a lock screen to show.
      ...(incident?.status === 'open' && { ransomwareIncidentId: incident.id }),
    });
  });

  router.post('/attempts/:id/finish', async (req, res) => {
    const { user, attempt } = await ownedAttempt(req);
    const { reason } = parseBody(finishAttemptSchema, req.body);

    // A day that has already ended just reports how it went, so a retried request is harmless.
    if (attempt.status !== 'playing') {
      res.json(await attemptSummary(db, attempt));
      return;
    }

    // A day cannot end while a lock screen is up. An incident whose deadline has passed fails the day instead;
    // one solved by a racing answer no longer blocks, and the normal checks below decide.
    const open = await db.ransomwareIncident.findMany({ where: { attemptId: attempt.id, status: 'open' } });
    if (open.length > 0) {
      const incidents = [];
      for (const incident of open) incidents.push(await expireIfDue(deps, user.id, incident, now()));
      const current = await db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
      if (current.status !== 'playing') {
        res.json(await attemptSummary(db, current));
        return;
      }
      if (incidents.some(({ status }) => status === 'open')) {
        throw new AppError(409, 'INCIDENT_OPEN', 'Deal with the ransomware incident first.');
      }
    }

    const { emailCount, clockSeconds } = dayRules[attempt.day as Day];
    if (reason === 'all_decided') {
      const decided = await db.verdict.count({ where: { attemptId: attempt.id } });
      if (decided !== emailCount) throw new AppError(409, 'NOT_ALL_DECIDED', 'Some emails are still waiting for a decision.');
    } else {
      // Every incident the player solved shortens the day by its clock bonus.
      const solved = await db.ransomwareIncident.count({ where: { attemptId: attempt.id, status: 'solved' } });
      const requiredMs = (clockSeconds - solved * SOLVED_CLOCK_BONUS_SECONDS) * 1000 - CLOCK_TOLERANCE_MS;
      if (now().getTime() - attempt.startedAt.getTime() < requiredMs) {
        throw new AppError(409, 'TOO_EARLY', 'The day is not over yet.');
      }
    }

    // Only one of two simultaneous finishes matches a playing row; the other reads the winner's result.
    const [passed] = await db.dayAttempt.updateManyAndReturn({
      where: { id: attempt.id, status: 'playing' },
      data: { status: 'passed', endedAt: now() },
    });
    if (passed) await announceDayCompleted(events, passed);
    const final = passed ?? (await db.dayAttempt.findUniqueOrThrow({ where: { id: attempt.id } }));

    res.json(await attemptSummary(db, final));
  });

  return router;
}
