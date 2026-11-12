import { useRef } from 'react';
import { ApiError } from '@/api/client';
import { openAttachment } from '@/api/ransomware';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';

/** Turns `attachmentOpened` into the API call and announces what the file was (spec §3, "Attachment"). */
export function useAttachmentOpener(): void {
  const attemptId = useRef<string | null>(null);
  // Emails whose attachment is being opened; a second click must not start a second request.
  const inFlight = useRef(new Set<string>());

  useGameEvent('dayStarted', ({ attemptId: id }) => {
    attemptId.current = id;
    inFlight.current = new Set();
  });

  useGameEvent('attachmentOpened', async ({ scenarioId }) => {
    const fail = (message: string) => gameBus.emit('attachmentFailed', { scenarioId, message });

    if (!attemptId.current) {
      fail('The day has not started.');
      return;
    }
    if (inFlight.current.has(scenarioId)) return;

    // A reply for a day that has since been replaced must not touch the new day's inbox or lock.
    const sentFor = attemptId.current;
    const pending = inFlight.current;
    const stale = () => attemptId.current !== sentFor;
    pending.add(scenarioId);

    try {
      const result = await openAttachment(sentFor, scenarioId);
      if (stale()) return;
      if (!result.malicious) {
        gameBus.emit('attachmentPreviewed', { scenarioId, preview: result.preview });
      } else if (result.incidentId !== null) {
        gameBus.emit('ransomwareTriggered', { incidentId: result.incidentId });
      } else {
        // The incident for this file is already over, so there is no lock to show again.
        fail('That file was already dealt with.');
      }
    } catch (error) {
      if (stale()) return;
      fail(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');
    } finally {
      pending.delete(scenarioId);
    }
  });
}
