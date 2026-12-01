// AI-assisted: this test file was generated with Claude (Anthropic) and reviewed by the author.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/api/client';
import { fetchPuzzle, submitAnswer, type AnswerResult, type PuzzleResult } from '@/api/ransomware';
import { gameBus } from '@/events/gameBus';
import type { GameEvents } from '@/events/types';
import { LockScreen } from './LockScreen';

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
  secondsLeft: 45,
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

async function mount() {
  const view = render(<LockScreen incidentId="i1" />);
  await flush();
  return view;
}

const key = (digit: number | string) => screen.getByRole('button', { name: String(digit) }) as HTMLButtonElement;
const submitButton = () => screen.getByRole('button', { name: /decrypt files/i }) as HTMLButtonElement;
const pick = (digit: number | string) => fireEvent.click(key(digit));
const form = () => submitButton().closest('form')!;

describe('LockScreen', () => {
  it('is a modal alertdialog named by its heading', async () => {
    await mount();

    const dialog = screen.getByRole('alertdialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    const heading = screen.getByRole('heading', { name: 'Your files have been encrypted!' });
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id);
    expect(screen.getByText(/Recover the decryption key/)).toBeTruthy();
  });

  it('shows the puzzle, the tries left and a countdown that drops each second', async () => {
    await mount();

    expect(puzzleMock).toHaveBeenCalledExactlyOnceWith('i1');
    expect(screen.getByRole('img', { name: 'Encrypted key fragment' }).getAttribute('src')).toBe('data:image/png;base64,first');
    expect(screen.getByText('3 tries left')).toBeTruthy();
    const timer = screen.getByRole('timer');
    expect(timer.textContent).toContain('0:45');

    await advance(1000);
    expect(timer.textContent).toContain('0:44');
  });

  it('does not put the per-second countdown in a live region', async () => {
    await mount();
    const timer = screen.getByRole('timer');
    expect(timer.getAttribute('aria-live')).toBeNull();
    expect(timer.closest('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]')).toBeNull();
  });

  it('focuses the first key when the puzzle appears', async () => {
    await mount();
    expect(document.activeElement).toBe(key(0));
  });

  it('offers the digits 0 to 9, and enables DECRYPT FILES once one is picked', async () => {
    await mount();
    for (let digit = 0; digit <= 9; digit += 1) expect(key(digit).getAttribute('aria-pressed')).toBe('false');
    expect(submitButton().disabled).toBe(true);

    pick(5);
    expect(key(5).getAttribute('aria-pressed')).toBe('true');
    expect(submitButton().disabled).toBe(false);

    pick(6);
    expect(key(5).getAttribute('aria-pressed')).toBe('false');
    expect(key(6).getAttribute('aria-pressed')).toBe('true');
  });

  it('typing a digit picks that key and moves focus to it', async () => {
    await mount();
    fireEvent.keyDown(key(0), { key: '4' });
    expect(key(4).getAttribute('aria-pressed')).toBe('true');
    expect(document.activeElement).toBe(key(4));
  });

  it('a picked 0 submits 0', async () => {
    answerMock.mockReturnValue(new Promise(() => {}));
    await mount();

    pick(0);
    fireEvent.click(submitButton());

    expect(answerMock).toHaveBeenCalledExactlyOnceWith('i1', 0);
  });

  it('Enter on a key submits that digit', async () => {
    answerMock.mockReturnValue(new Promise(() => {}));
    await mount();

    fireEvent.keyDown(key(8), { key: 'Enter' });

    expect(answerMock).toHaveBeenCalledExactlyOnceWith('i1', 8);
  });

  it('submitting with nothing picked sends nothing', async () => {
    await mount();
    fireEvent.submit(form());
    expect(answerMock).not.toHaveBeenCalled();
  });

  it('a correct answer emits breachChanged then ransomwareResolved', async () => {
    answerMock.mockResolvedValue(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    await mount();

    pick(7);
    fireEvent.click(submitButton());
    await flush();

    expect(log).toEqual([
      ['breachChanged', { breach: 30 }],
      ['ransomwareResolved', { incidentId: 'i1', solved: true }],
    ]);
  });

  it('a wrong answer announces the tries left, shows a fresh puzzle, and clears the pick and refocuses the keypad', async () => {
    answerMock.mockResolvedValue(reply({ triesLeft: 2 }));
    await mount();
    puzzleMock.mockResolvedValue(openPuzzle({ image: 'data:image/png;base64,second', triesLeft: 2 }));

    pick(3);
    fireEvent.click(submitButton());
    await flush();

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText('2 tries left')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toMatch(/didn't work/i);
    expect(screen.getByRole('img', { name: 'Encrypted key fragment' }).getAttribute('src')).toBe('data:image/png;base64,second');
    expect(key(3).getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(key(0));
    expect(screen.getByRole('status').textContent).toContain('2 tries left');
  });

  it('says "1 try left" on the last try', async () => {
    puzzleMock.mockResolvedValue(openPuzzle({ triesLeft: 1 }));
    await mount();
    expect(screen.getByText('1 try left')).toBeTruthy();
  });

  it('the third wrong answer emits ransomwareResolved then dayEnded ransomware', async () => {
    answerMock.mockResolvedValue(reply({ triesLeft: 0, status: 'failed' }));
    await mount();

    pick(3);
    fireEvent.click(submitButton());
    await flush();

    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('when the countdown runs out it asks the server, and a failed reply ends the day', async () => {
    puzzleMock.mockResolvedValueOnce(openPuzzle({ secondsLeft: 2 }));
    await mount();
    puzzleMock.mockResolvedValue({ status: 'failed' });

    await advance(2000);

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('timer').textContent).toContain('0:00');
    expect(log).toEqual([
      ['ransomwareResolved', { incidentId: 'i1', solved: false }],
      ['dayEnded', { reason: 'ransomware' }],
    ]);
  });

  it('a contained incident shows the offline message and a Continue button', async () => {
    puzzleMock.mockResolvedValue({ status: 'contained' });
    await mount();

    expect(screen.getByText('Decryption service offline — incident contained')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    const button = screen.getByRole('button', { name: 'Continue' });
    expect(document.activeElement).toBe(button);

    fireEvent.click(button);

    expect(log).toEqual([['ransomwareResolved', { incidentId: 'i1', solved: false, contained: true }]]);
  });

  it('a network error on the puzzle shows a retry, and the countdown keeps running', async () => {
    puzzleMock.mockRejectedValueOnce(networkError());
    await mount();

    expect(screen.getByRole('alert').textContent).toBe("Couldn't reach the server. Try again.");
    const timer = screen.getByRole('timer');
    const before = timer.textContent;
    await advance(1000);
    expect(timer.textContent).not.toBe(before);

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    await flush();

    expect(puzzleMock).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('img', { name: 'Encrypted key fragment' })).toBeTruthy();
    expect(document.activeElement).toBe(key(0));
  });

  it('a network error on the answer shows the message and keeps the picked digit', async () => {
    answerMock.mockRejectedValueOnce(networkError());
    await mount();

    pick(4);
    fireEvent.click(submitButton());
    await flush();

    expect(screen.getByRole('alert').textContent).toBe("Couldn't reach the server. Try again.");
    expect(key(4).getAttribute('aria-pressed')).toBe('true');
    expect(submitButton().disabled).toBe(false);
    expect(log).toEqual([]);
  });

  it('a puzzle reply of solved resolves without a breachChanged', async () => {
    puzzleMock.mockResolvedValue({ status: 'solved' });
    await mount();
    expect(log).toEqual([['ransomwareResolved', { incidentId: 'i1', solved: true }]]);
  });

  it('stops its timers and drops late replies once unmounted', async () => {
    let answer!: (value: AnswerResult) => void;
    answerMock.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    const { unmount } = await mount();

    pick(7);
    fireEvent.click(submitButton());
    unmount();
    answer(reply({ correct: true, status: 'solved', triesLeft: 3, breach: 30 }));
    await flush();

    expect(intervals().started).toBeGreaterThan(0);
    expect(intervals().running).toEqual([]);
    expect(log).toEqual([]);
  });

  it('gives focus back to where it was when it closes', async () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();

    const { unmount } = await mount();
    expect(screen.getByRole('alertdialog').contains(document.activeElement)).toBe(true);

    unmount();
    expect(document.activeElement).toBe(outside);
    outside.remove();
  });
});
