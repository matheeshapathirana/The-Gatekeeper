import { useCallback, useEffect, useReducer, useRef } from 'react';
import { gameBus } from '@/events/gameBus';
import { useGameEvent } from '@/events/useGameEvent';
import { formatArrivalTime } from './arrivalTime';
import { initialInboxState, inboxReducer, type InboxState } from './inboxState';

/** Keeps the inbox in step with the game bus; `select` is what clicking a row calls. */
export function useInbox(): { state: InboxState; select: (scenarioId: string) => void } {
  const [state, dispatch] = useReducer(inboxReducer, initialInboxState);

  // The latest state, so `select` can tell whether an email was already opened without resubscribing.
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });

  useGameEvent('dayStarted', () => dispatch({ type: 'reset' }));
  useGameEvent('emailArrived', ({ scenario }) =>
    dispatch({ type: 'arrived', scenario, arrivedAt: formatArrivalTime(new Date()) }),
  );
  useGameEvent('emailOpened', ({ scenarioId, openedAt }) => dispatch({ type: 'opened', scenarioId, openedAt }));
  useGameEvent('verdictGiven', ({ scenarioId, verdict }) => dispatch({ type: 'verdictGiven', scenarioId, verdict }));
  useGameEvent('verdictResolved', ({ scenarioId, result }) => dispatch({ type: 'resolved', scenarioId, result }));
  useGameEvent('verdictFailed', ({ scenarioId, message, retryable }) =>
    dispatch({ type: 'failed', scenarioId, message, retryable }),
  );

  const select = useCallback((scenarioId: string) => {
    const row = latest.current.rows.find((r) => r.scenario.id === scenarioId);
    if (!row) return;
    dispatch({ type: 'selected', scenarioId });
    if (row.openedAt === null) gameBus.emit('emailOpened', { scenarioId, openedAt: Date.now() });
  }, []);

  return { state, select };
}
