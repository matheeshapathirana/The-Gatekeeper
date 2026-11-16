import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { finishAttempt, startAttempt, type DaySummary, type StartedAttempt } from '@/api/game';
import type { GameEvents } from '@/events/types';
import { gameBus } from '../events/gameBus';
import { makeResult } from '../mail/testFixtures';
import type { DayRule } from './dayTimer';
import { useDayFlow } from './useDayFlow';

vi.mock('@/api/game');

const rule: DayRule = { emailCount: 2, arrivalSeconds: 5, clockSeconds: 60 };
const summary: DaySummary = {
  status: 'passed',
  failReason: null,
  score: 40,
  breach: 10,
  correct: 2,
  decided: 2,
  total: 2,
  missed: 0,
};

const startMock = vi.mocked(startAttempt);
const finishMock = vi.mocked(finishAttempt);

let started: GameEvents['dayStarted'][] = [];
let ended: GameEvents['dayEnded'][] = [];
let offs: Array<() => void> = [];

function attempt(id: string, day: number): StartedAttempt {
  return { ...rule, attemptId: id, day };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function emit<K extends keyof GameEvents>(type: K, payload: GameEvents[K]) {
  act(() => {
    gameBus.emit(type, payload);
  });
}

// Lets resolved promises (and the hook's state updates) settle.
async function flush() {
  await act(async () => {});
}

/** Renders the hook and starts day 1, so the phase is `playing`. */
async function setupPlaying() {
  const view = renderHook(() => useDayFlow());
  await act(async () => {
    await view.result.current.start(1);
  });
  return view;
}

/** Plays one decided email through the bus: given, then resolved. */
function decide(scenarioId: string) {
  emit('verdictGiven', { scenarioId, verdict: 'safe', seconds: 3 });
  emit('verdictResolved', { scenarioId, result: makeResult() });
}

beforeEach(() => {
  started = [];
  ended = [];
  offs = [gameBus.on('dayStarted', (p) => started.push(p)), gameBus.on('dayEnded', (p) => ended.push(p))];
  startMock.mockReset();
  finishMock.mockReset();
  startMock.mockResolvedValue(attempt('a1', 1));
  finishMock.mockResolvedValue(summary);
});

afterEach(() => {
  offs.forEach((off) => off());
  cleanup();
});

describe('useDayFlow', () => {
  it('start moves to playing and announces dayStarted', async () => {
    const { result } = renderHook(() => useDayFlow());
    expect(result.current.phase).toBe('idle');

    const pending = deferred<StartedAttempt>();
    startMock.mockReturnValueOnce(pending.promise);
    let done!: Promise<void>;
    act(() => {
      done = result.current.start(1);
    });
    expect(result.current.phase).toBe('starting');

    await act(async () => {
      pending.resolve(attempt('a1', 1));
      await done;
    });

    expect(startMock).toHaveBeenCalledExactlyOnceWith(1);
    expect(result.current).toMatchObject({
      phase: 'playing',
      day: 1,
      attemptId: 'a1',
      rule,
      startError: null,
      summary: null,
      finishError: null,
    });
    expect(started).toEqual([{ attemptId: 'a1', day: 1, clockSeconds: 60 }]);
  });

  it("shows the server's message and returns to idle when start fails, and clears it on the next start", async () => {
    startMock.mockRejectedValueOnce(new ApiError(403, 'DAY_LOCKED', 'Finish day 1 first.'));
    const { result } = renderHook(() => useDayFlow());

    await act(async () => {
      await result.current.start(2);
    });

    expect(result.current.phase).toBe('idle');
    expect(result.current.startError).toBe('Finish day 1 first.');
    expect(result.current.attemptId).toBeNull();
    expect(started).toHaveLength(0);

    const pending = deferred<StartedAttempt>();
    startMock.mockReturnValueOnce(pending.promise);
    let done!: Promise<void>;
    act(() => {
      done = result.current.start(1);
    });
    expect(result.current.startError).toBeNull();
    await act(async () => {
      pending.resolve(attempt('a1', 1));
      await done;
    });
    expect(result.current.phase).toBe('playing');
  });

  it('shows a generic message when start fails without an ApiError', async () => {
    startMock.mockRejectedValueOnce(new TypeError('boom'));
    const { result } = renderHook(() => useDayFlow());

    await act(async () => {
      await result.current.start(1);
    });

    expect(result.current.phase).toBe('idle');
    expect(result.current.startError).toBe('Something went wrong. Please try again.');
  });

  it('ignores start while starting, playing or ending', async () => {
    const pending = deferred<StartedAttempt>();
    startMock.mockReturnValueOnce(pending.promise);
    const { result } = renderHook(() => useDayFlow());

    // A double click: two calls in the same tick.
    let done!: Promise<void>;
    await act(async () => {
      done = result.current.start(1);
      void result.current.start(1);
    });
    expect(result.current.phase).toBe('starting');
    expect(startMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      pending.resolve(attempt('a1', 1));
      await done;
    });
    expect(result.current.phase).toBe('playing');
    await act(async () => {
      await result.current.start(1);
    });
    expect(startMock).toHaveBeenCalledTimes(1);

    decide('s1');
    emit('dayEnded', { reason: 'breach' });
    expect(result.current.phase).toBe('ending');
    await act(async () => {
      await result.current.start(1);
    });
    expect(startMock).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('ending');
  });

  it('ends with all_decided after the last verdict resolves', async () => {
    const { result } = await setupPlaying();

    decide('s1');
    expect(ended).toHaveLength(0);
    expect(result.current.phase).toBe('playing');

    decide('s2');

    expect(ended).toEqual([{ reason: 'all_decided' }]);
    expect(result.current.phase).toBe('ending');
  });

  it('clock end finishes at once with reason clock', async () => {
    const { result } = await setupPlaying();
    const reply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(reply.promise);
    // An open feedback card does not hold a clock end back.
    decide('s1');

    emit('dayEnded', { reason: 'clock' });

    expect(result.current.phase).toBe('ended');
    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'clock');
    expect(result.current.summary).toBeNull();

    await act(async () => reply.resolve(summary));

    expect(result.current.phase).toBe('ended');
    expect(result.current.summary).toEqual(summary);
    expect(result.current.finishError).toBeNull();
  });

  it.each(['verdictResolved', 'verdictFailed'] as const)(
    'clock end shows the end screen at once but finishes after the pending verdict settles (%s)',
    async (settled) => {
      const { result } = await setupPlaying();
      emit('verdictGiven', { scenarioId: 's1', verdict: 'report', seconds: 4 });

      emit('dayEnded', { reason: 'clock' });
      await flush();

      expect(result.current.phase).toBe('ended');
      expect(result.current.summary).toBeNull();
      expect(finishMock).not.toHaveBeenCalled();

      if (settled === 'verdictResolved') {
        emit('verdictResolved', { scenarioId: 's1', result: makeResult() });
      } else {
        emit('verdictFailed', { scenarioId: 's1', message: 'nope', retryable: false });
      }
      await flush();

      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'clock');
      expect(result.current.summary).toEqual(summary);

      // A late event after the finish does not send it again.
      emit('verdictFailed', { scenarioId: 's1', message: 'late', retryable: false });
      emit('feedbackClosed', { scenarioId: 's1' });
      await flush();
      expect(finishMock).toHaveBeenCalledTimes(1);
    },
  );

  it('waits for a pending verdict before finishing', async () => {
    const { result } = await setupPlaying();
    emit('verdictGiven', { scenarioId: 's1', verdict: 'safe', seconds: 2 });

    emit('dayEnded', { reason: 'breach' });
    await flush();

    expect(result.current.phase).toBe('ending');
    expect(finishMock).not.toHaveBeenCalled();

    emit('verdictFailed', { scenarioId: 's1', message: 'nope', retryable: false });
    await flush();

    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
    expect(result.current.phase).toBe('ended');
    expect(result.current.summary).toEqual(summary);
  });

  it('keeps waiting for the feedback card when the pending verdict resolves', async () => {
    const { result } = await setupPlaying();
    emit('verdictGiven', { scenarioId: 's1', verdict: 'safe', seconds: 2 });
    emit('dayEnded', { reason: 'breach' });

    emit('verdictResolved', { scenarioId: 's1', result: makeResult() });
    await flush();
    expect(finishMock).not.toHaveBeenCalled();
    expect(result.current.phase).toBe('ending');

    emit('feedbackClosed', { scenarioId: 's1' });
    await flush();
    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
  });

  it.each(['breach', 'all_decided'] as const)(
    '%s waits for feedbackClosed of the last verdict',
    async (reason) => {
      const { result } = await setupPlaying();
      decide('s1');
      decide('s2');
      ended.length = 0;

      emit('dayEnded', { reason });
      await flush();
      expect(result.current.phase).toBe('ending');
      expect(finishMock).not.toHaveBeenCalled();

      // Another email's card is not the one we wait for.
      emit('feedbackClosed', { scenarioId: 's1' });
      await flush();
      expect(result.current.phase).toBe('ending');
      expect(finishMock).not.toHaveBeenCalled();

      emit('feedbackClosed', { scenarioId: 's2' });
      await flush();
      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
      expect(result.current.phase).toBe('ended');
      expect(result.current.summary).toEqual(summary);
    },
  );

  it('does not wait for a feedback card that was closed before the day ended', async () => {
    const { result } = await setupPlaying();
    decide('s1');
    emit('feedbackClosed', { scenarioId: 's1' });

    emit('dayEnded', { reason: 'breach' });
    await flush();

    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
    expect(result.current.phase).toBe('ended');
  });

  it('finishes at once when the day ends before any verdict', async () => {
    const { result } = await setupPlaying();

    emit('dayEnded', { reason: 'ransomware' });
    await flush();

    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
    expect(result.current.phase).toBe('ended');
  });

  it('ignores a second dayEnded', async () => {
    const { result } = await setupPlaying();
    decide('s1');

    emit('dayEnded', { reason: 'breach' });
    // While waiting, a clock end must not cut the wait short or change the reason.
    emit('dayEnded', { reason: 'clock' });
    await flush();
    expect(result.current.phase).toBe('ending');
    expect(finishMock).not.toHaveBeenCalled();

    emit('feedbackClosed', { scenarioId: 's1' });
    await flush();
    emit('dayEnded', { reason: 'clock' });
    emit('dayEnded', { reason: 'breach' });
    await flush();

    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
  });

  it('does not emit all_decided when the last verdict resolves after the day already ended', async () => {
    const { result } = await setupPlaying();
    decide('s1');
    emit('verdictGiven', { scenarioId: 's2', verdict: 'safe', seconds: 2 });
    emit('dayEnded', { reason: 'breach' });

    emit('verdictResolved', { scenarioId: 's2', result: makeResult() });
    await flush();

    expect(ended).toEqual([{ reason: 'breach' }]);
    expect(result.current.phase).toBe('ending');
  });

  it('ignores dayEnded when no day is playing', async () => {
    const { result } = renderHook(() => useDayFlow());

    emit('dayEnded', { reason: 'clock' });
    await flush();

    expect(result.current.phase).toBe('idle');
    expect(finishMock).not.toHaveBeenCalled();
  });

  it('keeps the end screen with an error when finish fails, and retryFinish recovers', async () => {
    const { result } = await setupPlaying();
    finishMock.mockRejectedValueOnce(new ApiError(500, 'SERVER', 'The server is down.'));

    emit('dayEnded', { reason: 'clock' });
    await flush();

    expect(result.current.phase).toBe('ended');
    expect(result.current.finishError).toBe('The server is down.');
    expect(result.current.summary).toBeNull();

    act(() => result.current.retryFinish());
    expect(result.current.finishError).toBeNull();
    await flush();

    expect(finishMock).toHaveBeenCalledTimes(2);
    expect(finishMock).toHaveBeenLastCalledWith('a1', 'clock');
    expect(result.current.phase).toBe('ended');
    expect(result.current.summary).toEqual(summary);
    expect(result.current.finishError).toBeNull();
  });

  it('retryFinish does nothing unless the finish failed', async () => {
    const { result } = await setupPlaying();
    const reply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(reply.promise);
    emit('dayEnded', { reason: 'clock' });

    act(() => result.current.retryFinish());
    expect(finishMock).toHaveBeenCalledTimes(1);

    await act(async () => reply.resolve(summary));
    act(() => result.current.retryFinish());
    expect(finishMock).toHaveBeenCalledTimes(1);
  });

  it('ignores a finish reply that lands after a new day started', async () => {
    const { result } = await setupPlaying();
    const oldReply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(oldReply.promise);
    emit('dayEnded', { reason: 'clock' });
    startMock.mockResolvedValueOnce(attempt('a2', 2));
    await act(async () => {
      await result.current.start(2);
    });
    expect(result.current).toMatchObject({ phase: 'playing', attemptId: 'a2', summary: null });

    await act(async () => oldReply.resolve(summary));

    expect(result.current.phase).toBe('playing');
    expect(result.current.summary).toBeNull();
  });

  it('ignores the old finish reply when the new day has already ended too', async () => {
    const { result } = await setupPlaying();
    const oldReply = deferred<DaySummary>();
    const newReply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(oldReply.promise).mockReturnValueOnce(newReply.promise);
    emit('dayEnded', { reason: 'clock' });
    startMock.mockResolvedValueOnce(attempt('a2', 2));
    await act(async () => {
      await result.current.start(2);
    });
    emit('dayEnded', { reason: 'clock' });
    expect(finishMock).toHaveBeenLastCalledWith('a2', 'clock');

    await act(async () => oldReply.resolve({ ...summary, score: 999 }));
    expect(result.current.phase).toBe('ended');
    expect(result.current.summary).toBeNull();

    await act(async () => newReply.resolve(summary));
    expect(result.current.summary).toEqual(summary);
  });

  it('ignores a finish failure that lands after a new day started', async () => {
    const { result } = await setupPlaying();
    const oldReply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(oldReply.promise);
    emit('dayEnded', { reason: 'clock' });
    startMock.mockResolvedValueOnce(attempt('a2', 2));
    await act(async () => {
      await result.current.start(2);
    });

    await act(async () => oldReply.reject(new ApiError(500, 'SERVER', 'late')));

    expect(result.current.phase).toBe('playing');
    expect(result.current.finishError).toBeNull();
  });

  it('backToOffice returns to idle', async () => {
    const { result } = await setupPlaying();
    emit('dayEnded', { reason: 'clock' });
    await flush();
    expect(result.current.summary).toEqual(summary);

    act(() => result.current.backToOffice());

    expect(result.current.phase).toBe('idle');
    expect(result.current.summary).toBeNull();
    expect(result.current.finishError).toBeNull();
  });

  it('backToOffice does nothing while a day is starting, playing or ending', async () => {
    const reply = deferred<StartedAttempt>();
    startMock.mockReturnValueOnce(reply.promise);
    const { result } = renderHook(() => useDayFlow());
    let starting!: Promise<void>;
    act(() => {
      starting = result.current.start(1);
    });

    act(() => result.current.backToOffice());
    expect(result.current.phase).toBe('starting');

    await act(async () => {
      reply.resolve(attempt('a1', 1));
      await starting;
    });
    expect(result.current.phase).toBe('playing');
    expect(started).toEqual([{ attemptId: 'a1', day: 1, clockSeconds: rule.clockSeconds }]);

    act(() => result.current.backToOffice());
    expect(result.current.phase).toBe('playing');
    expect(result.current.attemptId).toBe('a1');

    emit('verdictGiven', { scenarioId: 's1', verdict: 'safe', seconds: 2 });
    emit('dayEnded', { reason: 'breach' });
    act(() => result.current.backToOffice());
    expect(result.current.phase).toBe('ending');

    // The day still finishes for the same attempt.
    emit('verdictFailed', { scenarioId: 's1', message: 'nope', retryable: false });
    await flush();
    expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
    expect(result.current.phase).toBe('ended');
  });

  it('ignores a finish reply that lands after backToOffice', async () => {
    const { result } = await setupPlaying();
    const reply = deferred<DaySummary>();
    finishMock.mockReturnValueOnce(reply.promise);
    emit('dayEnded', { reason: 'clock' });

    act(() => result.current.backToOffice());
    await act(async () => reply.resolve(summary));

    expect(result.current.phase).toBe('idle');
    expect(result.current.summary).toBeNull();
  });

  it('gives each start a new rule object and fresh counters', async () => {
    const { result } = await setupPlaying();
    const first = result.current.rule;
    decide('s1');
    emit('dayEnded', { reason: 'clock' });
    await flush();
    act(() => result.current.backToOffice());

    startMock.mockResolvedValueOnce(attempt('a2', 1));
    await act(async () => {
      await result.current.start(1);
    });

    expect(result.current.rule).toEqual(first);
    expect(result.current.rule).not.toBe(first);

    // One resolved verdict from the old day must not count towards the new day.
    ended.length = 0;
    decide('t1');
    expect(ended).toHaveLength(0);
    decide('t2');
    expect(ended).toEqual([{ reason: 'all_decided' }]);
  });

  it('stops listening to the bus on unmount', async () => {
    const { unmount } = await setupPlaying();
    unmount();

    emit('dayEnded', { reason: 'clock' });
    await flush();

    expect(finishMock).not.toHaveBeenCalled();
  });

  describe('ransomware incidents', () => {
    it('the end screen waits for an open incident', async () => {
      const { result } = await setupPlaying();
      decide('s1');
      decide('s2');
      expect(ended).toEqual([{ reason: 'all_decided' }]);
      emit('ransomwareTriggered', { incidentId: 'i1' });
      emit('feedbackClosed', { scenarioId: 's1' });
      emit('feedbackClosed', { scenarioId: 's2' });
      await flush();

      expect(result.current.phase).toBe('ending');
      expect(finishMock).not.toHaveBeenCalled();

      emit('ransomwareResolved', { incidentId: 'i1', solved: true });
      await flush();

      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
      expect(result.current.phase).toBe('ended');
      expect(result.current.summary).toEqual(summary);
    });

    it('a duplicate trigger is one incident, and a resolve for an unknown id is harmless', async () => {
      const { result } = await setupPlaying();
      decide('s1');
      emit('ransomwareTriggered', { incidentId: 'i1' });
      emit('ransomwareTriggered', { incidentId: 'i1' });
      emit('dayEnded', { reason: 'breach' });
      emit('feedbackClosed', { scenarioId: 's1' });
      emit('ransomwareResolved', { incidentId: 'ghost', solved: false });
      await flush();
      expect(result.current.phase).toBe('ending');
      expect(finishMock).not.toHaveBeenCalled();

      emit('ransomwareResolved', { incidentId: 'i1', solved: false });
      await flush();
      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
    });

    it('a failed resolution followed by dayEnded ransomware finishes once', async () => {
      const { result } = await setupPlaying();
      emit('ransomwareTriggered', { incidentId: 'i1' });

      emit('ransomwareResolved', { incidentId: 'i1', solved: false });
      emit('dayEnded', { reason: 'ransomware' });
      await flush();

      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'all_decided');
      expect(result.current.phase).toBe('ended');
    });

    it('a clock end with a Safe verdict in flight that opens an incident finishes only after the incident', async () => {
      const { result } = await setupPlaying();
      emit('verdictGiven', { scenarioId: 's1', verdict: 'safe', seconds: 2 });
      emit('dayEnded', { reason: 'clock' });
      await flush();
      expect(result.current.phase).toBe('ended');
      expect(finishMock).not.toHaveBeenCalled();

      // useVerdictSender emits verdictResolved before ransomwareTriggered.
      emit('verdictResolved', { scenarioId: 's1', result: makeResult({ ransomwareIncidentId: 'i1' }) });
      emit('ransomwareTriggered', { incidentId: 'i1' });
      await flush();
      expect(finishMock).not.toHaveBeenCalled();

      emit('ransomwareResolved', { incidentId: 'i1', solved: true });
      await flush();
      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a1', 'clock');
      expect(result.current.summary).toEqual(summary);
    });

    it('a new start forgets incidents of the old day', async () => {
      const { result } = await setupPlaying();
      emit('ransomwareTriggered', { incidentId: 'i1' });
      emit('dayEnded', { reason: 'clock' });
      await flush();
      act(() => result.current.backToOffice());
      startMock.mockResolvedValueOnce(attempt('a2', 2));
      await act(async () => {
        await result.current.start(2);
      });
      finishMock.mockClear();

      emit('dayEnded', { reason: 'breach' });
      await flush();

      expect(finishMock).toHaveBeenCalledExactlyOnceWith('a2', 'all_decided');
      expect(result.current.phase).toBe('ended');
    });
  });
});
