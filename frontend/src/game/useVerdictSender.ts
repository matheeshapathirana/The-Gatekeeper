import { useRef } from 'react';
import { ApiError } from '@/api/client';
import { postVerdict } from '@/api/game';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';

// After these the verdict can never succeed, so the buttons must not offer another try.
const FINAL_ERRORS = new Set(['ALREADY_DECIDED', 'ATTEMPT_OVER']);

/** Turns `verdictGiven` into the API call and announces the outcome (docs/05 §3, "Verdict sender"). */
export function useVerdictSender(): void {
  const attemptId = useRef<string | null>(null);

  useGameEvent('dayStarted', ({ attemptId: id }) => {
    attemptId.current = id;
  });

  useGameEvent('verdictGiven', async ({ scenarioId, verdict, seconds }) => {
    const fail = (message: string, retryable: boolean) =>
      gameBus.emit('verdictFailed', { scenarioId, message, retryable });

    if (!attemptId.current) {
      fail('The day has not started.', true);
      return;
    }

    // A reply for a day that has since been replaced must not touch the new day's HUD or inbox.
    const sentFor = attemptId.current;
    const stale = () => attemptId.current !== sentFor;

    try {
      const result = await postVerdict(sentFor, { scenarioId, verdict, seconds });
      if (stale()) return;
      gameBus.emit('verdictResolved', { scenarioId, result });
      gameBus.emit('breachChanged', { breach: result.breach });
      // A malicious attachment trusted as Safe still locks the desk (spec §3, "Triggers").
      if (result.ransomwareIncidentId) gameBus.emit('ransomwareTriggered', { incidentId: result.ransomwareIncidentId });
      if (result.dayFailed) gameBus.emit('dayEnded', { reason: 'breach' });
    } catch (error) {
      if (stale()) return;
      if (!(error instanceof ApiError)) {
        fail('Something went wrong. Please try again.', true);
        return;
      }
      fail(error.message, !FINAL_ERRORS.has(error.code));
      // The day is already over on the server; the finish call and its real reason belong to the day flow.
      if (error.code === 'ATTEMPT_OVER') gameBus.emit('dayEnded', { reason: 'clock' });
    }
  });
}
