import { useCallback, useEffect, useReducer, useRef } from 'react';
import { ApiError } from '@/api/client';
import { fetchPuzzle, submitAnswer, type AnswerResult, type PuzzleResult } from '@/api/ransomware';
import { gameBus } from '@/events/gameBus';

/** The incident's deadline is set when it starts (docs/02 §7), so the countdown can start before the first reply. */
const INCIDENT_SECONDS = 60;
export const MAX_TRIES = 3;

export const NETWORK_MESSAGE = "Couldn't reach the server. Try again.";
export const INCORRECT_MESSAGE = "That key didn't work. Here's a fresh fragment.";

export type LockPhase = 'loading' | 'puzzle' | 'checking' | 'contained';

type State = {
  phase: LockPhase;
  image: string | null;
  triesLeft: number;
  secondsLeft: number;
  /** A failed request; cleared by the next one. */
  error: string | null;
  /** The last answer was wrong; kept until the next answer. */
  incorrect: boolean;
  /** The puzzle could not be loaded and only a retry can fetch it. */
  canRetry: boolean;
  /** The incident is over here; nothing changes any more. */
  finished: boolean;
};

type Action =
  | { type: 'loading' }
  | { type: 'loaded'; image: string; triesLeft: number; secondsLeft: number }
  | { type: 'loadFailed'; message: string }
  | { type: 'checking' }
  | { type: 'wrong'; triesLeft: number }
  | { type: 'answerFailed'; message: string }
  | { type: 'contained' }
  | { type: 'finished' }
  | { type: 'tick' };

const initial: State = {
  phase: 'loading',
  image: null,
  triesLeft: MAX_TRIES,
  secondsLeft: INCIDENT_SECONDS,
  error: null,
  incorrect: false,
  canRetry: false,
  finished: false,
};

function reducer(state: State, action: Action): State {
  if (state.finished) return state;
  switch (action.type) {
    case 'loading':
      return { ...state, phase: 'loading', error: null, canRetry: false };
    case 'loaded':
      return {
        ...state,
        phase: 'puzzle',
        image: action.image,
        triesLeft: action.triesLeft,
        // The server's time left is the starting value. It never moves the countdown back up, except
        // after a local 0 the server does not agree with yet (its clock is the one that counts).
        secondsLeft: state.secondsLeft === 0 ? action.secondsLeft : Math.min(state.secondsLeft, action.secondsLeft),
        error: null,
        canRetry: false,
      };
    case 'loadFailed':
      return { ...state, phase: 'loading', error: action.message, canRetry: true };
    case 'checking':
      return { ...state, phase: 'checking', error: null, incorrect: false };
    case 'wrong':
      // The answered puzzle is used up on the server; the next one is on its way.
      return { ...state, phase: 'loading', image: null, triesLeft: action.triesLeft, incorrect: true };
    case 'answerFailed':
      return { ...state, phase: 'puzzle', error: action.message };
    case 'contained':
      return { ...state, phase: 'contained', image: null, error: null, incorrect: false, canRetry: false };
    case 'finished':
      return { ...state, phase: state.phase === 'contained' ? 'contained' : 'checking', canRetry: false, finished: true };
    case 'tick':
      return { ...state, secondsLeft: Math.max(0, state.secondsLeft - 1) };
  }
}

/** The text to show for a failed request: the server's own words, or ours when it could not be reached. */
function failureMessage(error: unknown): string {
  return error instanceof ApiError && error.code !== 'NETWORK' ? error.message : NETWORK_MESSAGE;
}

// After these the incident changed on the server; the puzzle route says what it is now.
const STALE_PUZZLE = new Set(['INCIDENT_CLOSED', 'NO_PUZZLE']);

export interface LockScreenState {
  phase: LockPhase;
  image: string | null;
  triesLeft: number;
  secondsLeft: number;
  message: string | null;
  /** The puzzle failed to load: show a Retry button. */
  canRetry: boolean;
  submit(digit: number): void;
  retry(): void;
  dismiss(): void;
}

/**
 * The lock screen's logic (spec §3): loads the incident's puzzle, counts down, sends answers and
 * announces how the incident ended, exactly once. Only the server can tell a right answer from a wrong one.
 */
export function useLockScreen(incidentId: string): LockScreenState {
  const [state, dispatch] = useReducer(reducer, initial);
  const live = useRef(true);
  const done = useRef(false);
  // Only the reply to the latest request counts.
  const latest = useRef(0);
  const current = useRef(state);
  current.current = state;

  const begin = () => {
    latest.current += 1;
    const id = latest.current;
    return () => live.current && !done.current && latest.current === id;
  };

  const finish = useCallback((emit: () => void) => {
    if (done.current) return;
    done.current = true;
    dispatch({ type: 'finished' });
    emit();
  }, []);

  const resolveFailed = useCallback(() => {
    finish(() => {
      // ransomware.resolved
      gameBus.emit('ransomwareResolved', { incidentId, solved: false });
      gameBus.emit('dayEnded', { reason: 'ransomware' });
    });
  }, [finish, incidentId]);

  const load = useCallback(() => {
    if (done.current) return;
    const fresh = begin();
    dispatch({ type: 'loading' });
    fetchPuzzle(incidentId).then(
      (result: PuzzleResult) => {
        if (!fresh()) return;
        if (result.status === 'open') {
          dispatch({ type: 'loaded', image: result.image, triesLeft: result.triesLeft, secondsLeft: result.secondsLeft });
        } else if (result.status === 'contained') {
          // ransomware.unavailable
          dispatch({ type: 'contained' });
        } else if (result.status === 'solved') {
          // Solved before (a reload): its Breach was announced with the answer, so only the end is.
          finish(() => gameBus.emit('ransomwareResolved', { incidentId, solved: true }));
        } else {
          resolveFailed();
        }
      },
      (error: unknown) => {
        if (fresh()) dispatch({ type: 'loadFailed', message: failureMessage(error) });
      },
    );
  }, [finish, incidentId, resolveFailed]);

  const submit = useCallback(
    (digit: number) => {
      if (done.current || current.current.phase !== 'puzzle') return;
      if (!Number.isInteger(digit) || digit < 0 || digit > 9) return;
      const fresh = begin();
      // Mark it checking now, so a second click before the re-render does not send again.
      current.current = { ...current.current, phase: 'checking' };
      dispatch({ type: 'checking' });
      submitAnswer(incidentId, digit).then(
        (result: AnswerResult) => {
          if (!fresh()) return;
          if (result.status === 'solved') {
            finish(() => {
              gameBus.emit('breachChanged', { breach: result.breach });
              // ransomware.resolved
              gameBus.emit('ransomwareResolved', { incidentId, solved: true });
              // Solving costs Breach too, and it can be what fails the day.
              if (result.dayFailed) gameBus.emit('dayEnded', { reason: 'breach' });
            });
          } else if (result.status === 'failed') {
            resolveFailed();
          } else {
            dispatch({ type: 'wrong', triesLeft: result.triesLeft });
            load();
          }
        },
        (error: unknown) => {
          if (!fresh()) return;
          if (error instanceof ApiError && STALE_PUZZLE.has(error.code)) load();
          else dispatch({ type: 'answerFailed', message: failureMessage(error) });
        },
      );
    },
    [finish, incidentId, load, resolveFailed],
  );

  const retry = useCallback(() => {
    if (current.current.canRetry) load();
  }, [load]);

  const dismiss = useCallback(() => {
    if (current.current.phase !== 'contained') return;
    finish(() => gameBus.emit('ransomwareResolved', { incidentId, solved: false, contained: true }));
  }, [finish, incidentId]);

  useEffect(() => {
    live.current = true;
    load();
    return () => {
      live.current = false;
    };
  }, [load]);

  // One tick a second while the incident is open here; it stops at 0, when contained, and when done.
  const running = !state.finished && state.phase !== 'contained' && state.secondsLeft > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => dispatch({ type: 'tick' }), 1000);
    return () => clearInterval(timer);
  }, [running]);

  // Time is up here: the server decides (it fails the incident once its deadline has passed).
  const timeUp = state.secondsLeft === 0 && state.phase === 'puzzle' && !state.finished;
  useEffect(() => {
    if (timeUp) load();
  }, [timeUp, load]);

  return {
    phase: state.phase,
    image: state.image,
    triesLeft: state.triesLeft,
    secondsLeft: state.secondsLeft,
    message: state.error ?? (state.incorrect ? INCORRECT_MESSAGE : null),
    canRetry: state.canRetry,
    submit,
    retry,
    dismiss,
  };
}
