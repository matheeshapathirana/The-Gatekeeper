import { useEffect, useRef } from 'react';
import { ApiError } from '@/api/client';
import { fetchNext } from '@/api/game';
import { gameBus } from '../events/gameBus';
import { arrivalsDue, type DayRule } from './dayTimer';

/** What the hook remembers about one attempt. A new attempt gets a fresh object. */
type Progress = {
  attemptId: string | null;
  /** Emails asked for so far, counting one still in flight. */
  requested: number;
  inFlight: boolean;
  /** No more emails will come: the day has none left, or the server refused us for good. */
  stopped: boolean;
};

function freshProgress(attemptId: string | null): Progress {
  return { attemptId, requested: 0, inFlight: false, stopped: false };
}

/**
 * Serves the day's emails on schedule: the first at once, then one per `arrivalSeconds`, up to
 * `emailCount`. Asks the server for the next email only when `activeMs` says one is due, keeps at
 * most one request in flight, and announces each email as `emailArrived`. A network error or 5xx is
 * retried on the next tick; a 4xx or a 204 ends the arrivals for this attempt.
 */
export function useArrivals({
  attemptId,
  rule,
  activeMs,
  running,
}: {
  attemptId: string | null;
  rule: DayRule | null;
  activeMs: number;
  running: boolean;
}): void {
  const progress = useRef<Progress>(freshProgress(attemptId));
  const mounted = useRef(true);

  // No listener or timer is created here; this only stops a late reply from emitting after unmount.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (progress.current.attemptId !== attemptId) progress.current = freshProgress(attemptId);
    const mine = progress.current;
    if (!attemptId || !rule || !running) return;
    if (mine.stopped || mine.inFlight || mine.requested >= arrivalsDue(rule, activeMs)) return;

    mine.inFlight = true;
    mine.requested += 1;
    // Only a reply for the attempt this hook is still on may do anything.
    const isCurrent = () => mounted.current && progress.current === mine;

    fetchNext(attemptId).then(
      (next) => {
        mine.inFlight = false;
        if (!isCurrent()) return;
        if (!next) {
          mine.stopped = true;
          return;
        }
        gameBus.emit('emailArrived', { scenario: next.scenario });
      },
      (error: unknown) => {
        mine.inFlight = false;
        mine.requested -= 1;
        const status = error instanceof ApiError ? error.status : 0;
        // 4xx: the session is gone or the day is over elsewhere; asking again will not help.
        if (status >= 400 && status < 500) mine.stopped = true;
      },
    );
  }, [attemptId, rule, activeMs, running]);
}
