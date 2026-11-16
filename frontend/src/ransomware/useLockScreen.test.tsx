import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { fetchPuzzle, submitAnswer, type AnswerResult, type PuzzleResult } from '@/api/ransomware';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { NETWORK_MESSAGE, useLockScreen } from './useLockScreen';

vi.mock('@/api/ransomware');

const puzzleMock = vi.mocked(fetchPuzzle);
const answerMock = vi.mocked(submitAnswer);

type Logged = { [K in keyof GameEvents]: [K, GameEvents[K]] }[keyof GameEvents];

let log: Logged[];
let unsubscribe: (() => void)[];

const openPuzzle = (change: Partial<Extract<PuzzleResult, { status: 'open' }>> = {}): PuzzleResult => ({
  status: 'open',
  image: 'data:image/png;base64,first',
  triesLeft: 3,
  secondsLeft: 60,
  ...change,
});
const reply = (change: Partial<AnswerResult> = {}): AnswerResult => ({
  correct: false,
  triesLeft: 2,
  status: 'open',
  breach: 20,
  dayFailed: false,
  ...change,
});
const networkError = () => new ApiError(0, 'NETWORK', "We can't reach the server. Check your connection and try again.");

/** A promise the test settles by hand, to hold a reply in flight. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  vi.useFakeTimers();
  puzzleMock.mockReset();
  answerMock.mockReset();
  puzzleMock.mockResolvedValue(openPuzzle());
  log = [];
  unsubscribe = (['breachChanged', 'ransomwareResolved', 'dayEnded'] as const).map((type) =>
    gameBus.on(type, ((payload: never) => log.push([type, payload] as Logged)) as never),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  unsubscribe.forEach((off) => off());
  vi.useRealTimers();
});

/** The intervals started since the test began, and those of them never cleared. */
let intervals: () => { started: number; running: unknown[] };
beforeEach(() => {
  const started = vi.spyOn(globalThis, 'setInterval');
  const cleared = vi.spyOn(globalThis, 'clearInterval');
  intervals = () => {
    const ids = started.mock.results.map((r) => r.value);
    return { started: ids.length, running: ids.filter((id) => !cleared.mock.calls.some(([c]) => c === id)) };
  };
});

const flush = async () => {
  for (let i = 0; i < 3; i += 1) await act(async () => {});
};

async function advance(ms: number) {
  for (let left = ms; left > 0; left -= 1000) {
    await act(async () => {
      vi.advanceTimersByTime(Math.min(1000, left));
    });
  }
  await flush();
}

async function mount(incidentId = 'i1') {
  const view = renderHook(() => useLockScreen(incidentId));
  await flush();
  return view;
}

describe('useLockScreen', () => {
  it('fetches the puzzle once on mount and shows it', async () => {
    puzzleMock.mockResolvedValue(openPuzzle({ secondsLeft: 45 }));
    const { result } = renderHook(() => useLockScreen('i1'));
    expect(result.current.phase).toBe('loading');
    await flush();

    expect(puzzleMock).toHaveBeenCalledExactlyOnceWith('i1');
    expect(result.current).toMatchObject({
      phase: 'puzzle',
      image: 'data:image/png;base64,first',
      triesLeft: 3,
      secondsLeft: 45,
      message: null,
    });
  });

  it('counts down one second at a time from the server value', async () => {
    puzzleMock.mockResolvedValue(openPuzzle({ secondsLeft: 45 }));
    const { result } = await mount();

    await advance(1000);
    expect(result.current.secondsLeft).toBe(44);
    await advance(3000);
    expect(result.current.secondsLeft).toBe(41);
  });

  it('submits the digit, including 0', async () => {
    answerMock.mockReturnValue(new Promise(() => {}));
    const { result } = await mount();

    act(() => result.current.submit(0));

    expect(answerMock).toHaveBeenCalledExactlyOnceWith('i1', 0);
    expect(result.current.phase).toBe('checking');
  });

  it('ignores a submit while an answer is being checked', async () => {
    answerMock.mockReturnValue(new Promise(() => {}));
    const { result } = await mount();

    act(() => result.current.submit(4));
    act(() => result.current.submit(5));

    expect(answerMock).toHaveBeenCalledOnce();
  });

  it('a correct answer announces the breach, then the solve, and does not end the day', async () => {
    answerMock.mockResolvedValue(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    const { result } = await mount();

    act(() => result.current.submit(7));
    await flush();

    expect(log).toEqual([
      ['breachChanged', { breach: 30 }],
      ['ransomwareResolved', { incidentId: 'i1', solved: true }],
    ]);
  });

  it('a correct answer that pushes the Breach to 100 ends the day as breached', async () => {
    answerMock.mockResolvedValue(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 100, dayFailed: true }));
    const { result } = await mount();

    act(() => result.current.submit(7));
    await flush();

    expect(log).toEqual([
      ['breachChanged', { breach: 100 }],
      ['ransomwareResolved', { incidentId: 'i1', solved: true }],
      ['dayEnded', { reason: 'breach' }],
    ]);
  });

  it('a wrong answer with tries left shows the tries and loads a fresh puzzle', async () => {
    answerMock.mockResolvedValue(reply({ triesLeft: 2 }));
    const { result } = await mount();
    puzzleMock.mockResolvedValue(openPuzzle({ image: 'data:image/png;base64,second', triesLeft: 2, secondsLeft: 50 }));

    act(() => result.current.submit(3));
    await flush();

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ phase: 'puzzle', image: 'data:image/png;base64,second', triesLeft: 2 });
    expect(result.current.message).toMatch(/didn't work/i);
    expect(log).toEqual([]);
  });

  it('never moves the countdown back up when a fresh puzzle arrives', async () => {
    answerMock.mockResolvedValue(reply({ triesLeft: 2 }));
    const { result } = await mount();
    await advance(5000);
    puzzleMock.mockResolvedValue(openPuzzle({ image: 'data:image/png;base64,second', triesLeft: 2, secondsLeft: 56 }));

    act(() => result.current.submit(3));
    await flush();

    expect(result.current.secondsLeft).toBe(55);
  });

  it('the third wrong answer fails the incident and ends the day', async () => {
    answerMock.mockResolvedValue(reply({ triesLeft: 0, status: 'failed' }));
    const { result } = await mount();

    act(() => result.current.submit(3));
    await flush();

    expect(puzzleMock).toHaveBeenCalledOnce();
    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('asks the server when the countdown reaches 0, and fails on its reply', async () => {
    puzzleMock.mockResolvedValueOnce(openPuzzle({ secondsLeft: 3 }));
    const { result } = await mount();
    puzzleMock.mockResolvedValue({ status: 'failed' });

    await advance(2000);
    expect(puzzleMock).toHaveBeenCalledOnce();
    await advance(1000);

    expect(result.current.secondsLeft).toBe(0);
    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('keeps counting when the server says there is still a second left at 0', async () => {
    puzzleMock.mockResolvedValueOnce(openPuzzle({ secondsLeft: 1 }));
    puzzleMock.mockResolvedValueOnce(openPuzzle({ secondsLeft: 1 }));
    const { result } = await mount();
    puzzleMock.mockResolvedValue({ status: 'failed' });

    await advance(1000);
    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(result.current.secondsLeft).toBe(1);
    expect(log).toEqual([]);

    await advance(1000);
    expect(puzzleMock).toHaveBeenCalledTimes(3);
    expect(log).toHaveLength(2);
  });

  it('a contained incident waits for Continue, which resolves it without ending the day', async () => {
    puzzleMock.mockResolvedValue({ status: 'contained' });
    const { result } = await mount();

    expect(result.current.phase).toBe('contained');
    expect(log).toEqual([]);
    await advance(70_000);
    expect(log).toEqual([]);

    act(() => result.current.dismiss());
    act(() => result.current.dismiss());

    expect(log).toEqual([['ransomwareResolved', { incidentId: 'i1', solved: false, contained: true }]]);
  });

  it('a puzzle reply of solved (a reload after the solve) resolves without a second breachChanged', async () => {
    puzzleMock.mockResolvedValue({ status: 'solved' });
    await mount();

    expect(log).toEqual([['ransomwareResolved', { incidentId: 'i1', solved: true }]]);
  });

  it('a puzzle reply of failed fails at once', async () => {
    puzzleMock.mockResolvedValue({ status: 'failed' });
    await mount();

    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('a network error on the puzzle offers a retry while the countdown keeps running', async () => {
    puzzleMock.mockRejectedValueOnce(networkError());
    const { result } = await mount();

    expect(result.current).toMatchObject({ phase: 'loading', message: NETWORK_MESSAGE, canRetry: true });
    expect(NETWORK_MESSAGE).toBe("Couldn't reach the server. Try again.");
    await advance(2000);
    expect(result.current.secondsLeft).toBe(58);

    act(() => result.current.retry());
    await flush();

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ phase: 'puzzle', message: null, canRetry: false });
  });

  it('a network error on the answer shows the message and lets the player submit again', async () => {
    answerMock.mockRejectedValueOnce(networkError());
    const { result } = await mount();

    act(() => result.current.submit(6));
    await flush();

    expect(result.current).toMatchObject({ phase: 'puzzle', message: NETWORK_MESSAGE, image: 'data:image/png;base64,first' });
    expect(log).toEqual([]);

    answerMock.mockResolvedValue(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    act(() => result.current.submit(6));
    await flush();
    expect(log).toHaveLength(2);
  });

  it('an answer to an incident the server already closed asks the puzzle for how it ended', async () => {
    answerMock.mockRejectedValueOnce(new ApiError(409, 'INCIDENT_CLOSED', 'This incident is already over.'));
    const { result } = await mount();
    puzzleMock.mockResolvedValue({ status: 'failed' });

    act(() => result.current.submit(6));
    await flush();

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('emits the resolution once when the countdown and a correct answer race', async () => {
    puzzleMock.mockResolvedValueOnce(openPuzzle({ secondsLeft: 1 }));
    const answer = deferred<AnswerResult>();
    answerMock.mockReturnValue(answer.promise);
    const { result } = await mount();
    puzzleMock.mockResolvedValue({ status: 'solved' });

    act(() => result.current.submit(7));
    await advance(1000);
    answer.resolve(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    await flush();
    // Whatever the timer does next, the incident is over.
    await advance(5000);

    expect(log.filter(([type]) => type === 'ransomwareResolved')).toHaveLength(1);
    expect(log).toEqual([
      ['breachChanged', { breach: 30 }],
      ['ransomwareResolved', { incidentId: 'i1', solved: true }],
    ]);
  });

  it('stops the countdown and drops late replies once unmounted', async () => {
    const answer = deferred<AnswerResult>();
    answerMock.mockReturnValue(answer.promise);
    const { result, unmount } = await mount();

    act(() => result.current.submit(7));
    unmount();
    answer.resolve(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    await flush();

    expect(intervals().started).toBeGreaterThan(0);
    expect(intervals().running).toEqual([]);
    expect(log).toEqual([]);
  });

  it('drops a late puzzle reply after unmount', async () => {
    const puzzle = deferred<PuzzleResult>();
    puzzleMock.mockReturnValue(puzzle.promise);
    const { unmount } = renderHook(() => useLockScreen('i1'));

    unmount();
    puzzle.resolve({ status: 'failed' });
    await flush();

    expect(log).toEqual([]);
  });
});
