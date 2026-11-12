import { Router, type Request } from 'express';
import type { AppDeps } from '../app.js';
import { authedUser } from '../auth/requireAuth.js';
import { AppError } from '../errors.js';
import type { RansomwareIncident } from '../generated/prisma/client.js';
import type { Scenario } from '../scenarios/schema.js';
import { parseBody } from '../validate.js';
import { createAttemptGuards } from './guards.js';
import { expireIfDue, failIncidentWith, MAX_TRIES, SOLVED_BREACH, triggerIncident } from './incidents.js';
import { answerSchema } from './schemas.js';
import { BREACH_LIMIT } from './scoring.js';

const noPuzzle = () => new AppError(409, 'NO_PUZZLE', 'Ask for the puzzle before answering it.');

// What the lock screen shows. The solution is never part of it.
function showPuzzle(incident: RansomwareIncident, now: Date) {
  return {
    status: 'open' as const,
    image: `data:image/png;base64,${incident.puzzleImage}`,
    triesLeft: MAX_TRIES - incident.triesUsed,
    secondsLeft: Math.max(1, Math.ceil((incident.deadlineAt.getTime() - now.getTime()) / 1000)),
  };
}

export function createRansomwareRouter(deps: AppDeps): Router {
  const { db, puzzles, now = () => new Date() } = deps;
  const { playingAttempt } = createAttemptGuards(deps);
  const router = Router();

  // An incident belongs to the player whose attempt it is.
  async function ownedIncident(req: Request) {
    const user = authedUser(req);
    const found = await db.ransomwareIncident.findUnique({
      where: { id: String(req.params.incidentId) },
      include: { attempt: { select: { userId: true } } },
    });
    if (!found) throw new AppError(404, 'INCIDENT_NOT_FOUND', 'No such incident.');
    const { attempt, ...incident } = found;
    if (attempt.userId !== user.id) throw new AppError(403, 'NOT_YOUR_INCIDENT', 'This incident belongs to another player.');
    return incident;
  }

  // Opening a file is where a malicious attachment bites; a harmless one just shows its preview.
  router.post('/attempts/:id/attachments/:scenarioId/open', async (req, res) => {
    const { attempt } = await playingAttempt(req);
    const scenarioId = String(req.params.scenarioId);

    const slot = await db.attemptScenario.findUnique({
      where: { attemptId_scenarioId: { attemptId: attempt.id, scenarioId } },
      include: { scenario: true },
    });
    if (!slot) throw new AppError(404, 'NOT_IN_ATTEMPT', 'That email is not part of this day.');
    if (!slot.servedAt) throw new AppError(409, 'NOT_SERVED', 'That email has not arrived yet.');

    // Validated by the scenario schema before it was seeded.
    const { attachment } = slot.scenario.content as Scenario['public'];
    if (!attachment) throw new AppError(404, 'NO_ATTACHMENT', 'That email has no attachment.');

    if (!slot.scenario.maliciousAttachment) {
      res.json({ malicious: false, preview: attachment.preview });
      return;
    }

    // One lock screen per email: an incident already solved, failed or contained has nothing left to show.
    const incident = await triggerIncident(db, attempt.id, scenarioId, now());
    res.json({ malicious: true, incidentId: incident.status === 'open' ? incident.id : null });
  });

  // Idempotent: the stored puzzle is returned until it is answered, so a reload never changes the answer.
  router.post('/ransomware/:incidentId/puzzle', async (req, res) => {
    let incident = await ownedIncident(req);
    const { id } = incident;

    // Loops only when a racing wrong answer cleared the puzzle between our write and our read.
    for (;;) {
      incident = await expireIfDue(db, incident, now());
      if (incident.status !== 'open') {
        res.json({ status: incident.status });
        return;
      }
      // A solution of 0 is a real puzzle, so compare with null.
      if (incident.solution !== null && incident.puzzleImage !== null) {
        res.json(showPuzzle(incident, now()));
        return;
      }

      const puzzle = await puzzles.getPuzzle();
      // Both writes need an open incident still without a whole puzzle: of two racing calls, only the
      // first stores its puzzle, and both then return the stored one. A solution without its image counts
      // as no puzzle, so the store always lands and the loop never asks again for the same reason.
      const noPuzzleYet = { id, status: 'open' as const, OR: [{ solution: null }, { puzzleImage: null }] };
      if (puzzle === null) {
        // ransomware.unavailable
        await db.ransomwareIncident.updateMany({
          where: noPuzzleYet,
          data: { status: 'contained' },
        });
      } else {
        await db.ransomwareIncident.updateMany({
          where: noPuzzleYet,
          data: { solution: puzzle.solution, puzzleImage: puzzle.imageBase64 },
        });
      }
      incident = await db.ransomwareIncident.findUniqueOrThrow({ where: { id } });
    }
  });

  router.post('/ransomware/:incidentId/answer', async (req, res) => {
    const owned = await ownedIncident(req);
    const { answer } = parseBody(answerSchema, req.body);

    const incident = await expireIfDue(db, owned, now());
    if (incident.status !== 'open') throw new AppError(409, 'INCIDENT_CLOSED', 'This incident is already over.');
    if (incident.solution === null) throw noPuzzle();

    const correct = incident.solution === answer;
    const triesUsed = correct ? incident.triesUsed : incident.triesUsed + 1;

    // The incident, the attempt and any failed day change together. Every write is guarded on the
    // puzzle just read, so a double submit or a racing answer counts once; the loser gets NO_PUZZLE.
    const { status, attempt } = await db.$transaction(async (tx) => {
      const puzzleRead = { id: incident.id, status: 'open' as const, solution: incident.solution, triesUsed: incident.triesUsed };

      if (correct) {
        const { count } = await tx.ransomwareIncident.updateMany({ where: puzzleRead, data: { status: 'solved' } });
        if (count === 0) throw noPuzzle();

        // Solving still costs Breach, and it can be what ends the day.
        const [totals] = await tx.dayAttempt.updateManyAndReturn({
          where: { id: incident.attemptId, status: 'playing' },
          data: { breach: { increment: SOLVED_BREACH } },
        });
        if (totals && totals.breach >= BREACH_LIMIT) {
          await tx.dayAttempt.update({
            where: { id: incident.attemptId },
            data: { breach: BREACH_LIMIT, status: 'failed', failReason: 'breach', endedAt: now() },
          });
        }
        // ransomware.resolved
      } else {
        // A wrong answer burns this puzzle; the client asks /puzzle for a fresh one.
        const { count } = await tx.ransomwareIncident.updateMany({
          where: puzzleRead,
          data: { triesUsed, solution: null, puzzleImage: null },
        });
        if (count === 0) throw noPuzzle();
        if (triesUsed >= MAX_TRIES) await failIncidentWith(tx, incident, now());
      }

      const after = await tx.ransomwareIncident.findUniqueOrThrow({ where: { id: incident.id }, select: { status: true } });
      const attempt = await tx.dayAttempt.findUniqueOrThrow({
        where: { id: incident.attemptId },
        select: { breach: true, status: true },
      });
      return { status: after.status, attempt };
    });

    res.json({
      correct,
      triesLeft: MAX_TRIES - triesUsed,
      status,
      breach: attempt.breach,
      dayFailed: attempt.status === 'failed',
    });
  });

  return router;
}
