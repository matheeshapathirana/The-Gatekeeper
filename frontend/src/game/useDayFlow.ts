import { useCallback, useEffect, useReducer, useRef } from 'react';
import { ApiError } from '@/api/client';
import { finishAttempt, startAttempt, type DaySummary } from '@/api/game';
import { gameBus } from '@/events/gameBus';
import type { DayEndReason } from '@/events/types';
import { useGameEvent } from '@/events/useGameEvent';
import type { DayRule } from './dayTimer';

/**
 * `ending`: the day is over but the end screen is not showing yet (waiting for the last
 * feedback card and for verdicts in flight). `ended`: the end screen shows; `summary` may still load.
 */
export type DayPhase = 'idle' | 'starting' | 'playing' | 'ending' | 'ended';

type State = {
  phase: DayPhase;
  day: number | null;
  attemptId: string | null;
  rule: DayRule | null;
  startError: string | null;
  summary: DaySummary | null;
  finishError: string | null;
};

type Action =
  | { type: 'starting' }
  | { type: 'started'; day: number; attemptId: string; rule: DayRule }
  | { type: 'startFailed'; message: string }
  | { type: 'ending' }
  | { type: 'ended' }
  | { type: 'finishing' }
  | { type: 'finished'; summary: DaySummary }
  | { type: 'finishFailed'; message: string }
  | { type: 'reset' };

const initial: State = {
  phase: 'idle',
  day: null,
  attemptId: null,
  rule: null,
  startError: null,
  summary: null,
  finishError: null,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'starting':
      return { ...initial, phase: 'starting' };
    case 'started':
      return { ...initial, phase: 'playing', day: action.day, attemptId: action.attemptId, rule: action.rule };
    case 'startFailed':
      return { ...initial, startError: action.message };
    case 'ending':
      return { ...state, phase: 'ending' };
    case 'ended':
      return { ...state, phase: 'ended' };
    case 'finishing':
      return { ...state, finishError: null };
    case 'finished':
      return { ...state, summary: action.summary, finishError: null };
    case 'finishFailed':
      return { ...state, summary: null, finishError: action.message };
    case 'reset':
      return initial;
  }
}

const GENERIC_ERROR = 'Something went wrong. Please try again.';

function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : GENERIC_ERROR;
}

export type DayFlow = State & {
  start(day: number): Promise<void>;
  retryFinish(): void;
  backToOffice(): void;
  exitDay(): void;
};

/**
 * The day's lifecycle: start the attempt, watch for the end, wait for the last feedback card,
 * then ask the server for the summary.
 */
export function useDayFlow(): DayFlow {
  const [state, dispatch] = useReducer(reducer, initial);

  // The event handlers run synchronously, possibly several in one tick, before React re-renders.
  // So the decisions are made on refs, and the reducer only carries what the screen shows.
  const phase = useRef<DayPhase>('idle');
  const attemptId = useRef<string | null>(null);
  const emailCount = useRef(0);
  const pending = useRef(new Set<string>());
  const closed = useRef(new Set<string>());
  // Ransomware incidents still open: the day's end screen waits for them to be resolved.
  const incidents = useRef(new Set<string>());
  const resolvedCount = useRef(0);
  const lastResolved = useRef<string | null>(null);
  const endReason = useRef<DayEndReason | null>(null);
  const finishing = useRef<string | null>(null);
  // The end screen shows, but `finish` waits for the verdicts still in flight.
  const finishWaiting = useRef(false);
  const startSeq = useRef(0);
  const failedFinish = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const goTo = (next: DayPhase) => {
    phase.current = next;
  };

  const finish = useCallback((id: string) => {
    if (finishing.current === id) return;
    finishing.current = id;
    failedFinish.current = false;
    dispatch({ type: 'finishing' });
    const reason = endReason.current === 'clock' ? 'clock' : 'all_decided';
    // Leaving the end screen (a new start, back to the office) clears the attempt id, so a late reply is dropped.
    const current = () => mounted.current && attemptId.current === id;
    finishAttempt(id, reason).then(
      (summary) => {
        if (finishing.current === id) finishing.current = null;
        if (current()) dispatch({ type: 'finished', summary });
      },
      (error: unknown) => {
        if (finishing.current === id) finishing.current = null;
        if (!current()) return;
        failedFinish.current = true;
        dispatch({ type: 'finishFailed', message: messageOf(error) });
      },
    );
  }, []);

  // A verdict still in flight would be rejected as ATTEMPT_OVER, and an open incident as INCIDENT_OPEN,
  // so `finish` waits for both, for every end reason.
  const finishWhenSettled = () => {
    const id = attemptId.current;
    if (!finishWaiting.current || !id || pending.current.size > 0 || incidents.current.size > 0) return;
    finishWaiting.current = false;
    finish(id);
  };

  const showEndScreen = () => {
    if (!attemptId.current) return;
    goTo('ended');
    dispatch({ type: 'ended' });
    finishWaiting.current = true;
    finishWhenSettled();
  };

  // While `ending`: the day finishes once no verdict is in flight and the card of the last one is closed.
  const finishIfReady = () => {
    if (phase.current !== 'ending' || pending.current.size > 0 || incidents.current.size > 0) return;
    if (lastResolved.current !== null && !closed.current.has(lastResolved.current)) return;
    showEndScreen();
  };

  useGameEvent('verdictGiven', ({ scenarioId }) => {
    pending.current.add(scenarioId);
  });

  useGameEvent('verdictResolved', ({ scenarioId, result }) => {
    pending.current.delete(scenarioId);
    // ransomwareTriggered comes right after this event, too late for the finish checks below.
    if (result.ransomwareIncidentId) incidents.current.add(result.ransomwareIncidentId);
    lastResolved.current = scenarioId;
    resolvedCount.current += 1;
    if (phase.current === 'playing' && resolvedCount.current === emailCount.current) {
      gameBus.emit('dayEnded', { reason: 'all_decided' });
    }
    finishIfReady();
    finishWhenSettled();
  });

  useGameEvent('verdictFailed', ({ scenarioId }) => {
    pending.current.delete(scenarioId);
    finishIfReady();
    finishWhenSettled();
  });

  useGameEvent('feedbackClosed', ({ scenarioId }) => {
    closed.current.add(scenarioId);
    finishIfReady();
  });

  useGameEvent('ransomwareTriggered', ({ incidentId }) => {
    incidents.current.add(incidentId);
  });

  useGameEvent('ransomwareResolved', ({ incidentId }) => {
    incidents.current.delete(incidentId);
    finishIfReady();
    finishWhenSettled();
  });

  useGameEvent('dayEnded', ({ reason }) => {
    if (phase.current !== 'playing') return;
    endReason.current = reason;
    if (reason === 'clock') {
      showEndScreen();
      return;
    }
    goTo('ending');
    dispatch({ type: 'ending' });
    finishIfReady();
  });

  const start = useCallback(async (day: number) => {
    // A double click must not create two attempts.
    if (phase.current === 'starting' || phase.current === 'playing' || phase.current === 'ending') return;
    goTo('starting');
    const seq = ++startSeq.current;
    // Only the reply to the latest start, while still starting, may move the day on.
    const current = () => mounted.current && startSeq.current === seq && phase.current === 'starting';
    // The old day's late replies no longer belong to anything.
    attemptId.current = null;
    finishing.current = null;
    finishWaiting.current = false;
    failedFinish.current = false;
    dispatch({ type: 'starting' });

    try {
      const started = await startAttempt(day);
      const { attemptId: id, day: startedDay, emailCount: count, arrivalSeconds, clockSeconds } = started;
      if (!current()) return;
      attemptId.current = id;
      emailCount.current = count;
      pending.current = new Set();
      closed.current = new Set();
      incidents.current = new Set();
      resolvedCount.current = 0;
      lastResolved.current = null;
      endReason.current = null;
      goTo('playing');
      // A new object every time, so the clock and the arrivals start over even for the same numbers.
      dispatch({
        type: 'started',
        day: startedDay,
        attemptId: id,
        rule: { emailCount: count, arrivalSeconds, clockSeconds },
      });
      gameBus.emit('dayStarted', { attemptId: id, day: startedDay, clockSeconds });
    } catch (error) {
      if (!current()) return;
      goTo('idle');
      dispatch({ type: 'startFailed', message: messageOf(error) });
    }
  }, []);

  const retryFinish = useCallback(() => {
    const id = attemptId.current;
    if (phase.current === 'ended' && id && failedFinish.current) finish(id);
  }, [finish]);

  // Only the end screen leads back to the office; a day being started or played is not dropped.
  const leave = useCallback(() => {
    goTo('idle');
    startSeq.current += 1;
    attemptId.current = null;
    finishing.current = null;
    finishWaiting.current = false;
    failedFinish.current = false;
    dispatch({ type: 'reset' });
  }, []);

  const backToOffice = useCallback(() => {
    if (phase.current === 'ended') leave();
  }, [leave]);

  // Quitting mid-day: the attempt is dropped unfinished, so it earns no score and no report.
  const exitDay = useCallback(() => {
    if (phase.current === 'playing') leave();
  }, [leave]);

  return { ...state, start, retryFinish, backToOffice, exitDay };
}
