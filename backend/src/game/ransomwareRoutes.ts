import { Router } from 'express';
import type { AppDeps } from '../app.js';
import { AppError } from '../errors.js';
import type { Scenario } from '../scenarios/schema.js';
import { createAttemptGuards } from './guards.js';
import { triggerIncident } from './incidents.js';

export function createRansomwareRouter(deps: AppDeps): Router {
  const { db, now = () => new Date() } = deps;
  const { playingAttempt } = createAttemptGuards(deps);
  const router = Router();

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

    const incident = await triggerIncident(db, attempt.id, scenarioId, now());
    res.json({ malicious: true, incidentId: incident.id });
  });

  return router;
}
